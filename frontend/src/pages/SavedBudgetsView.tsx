import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Bike,
  Bookmark,
  Car,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { InfoPopover } from '../components/InfoPopover';
import type { SavedBudget } from '../types/budget';
import {
  formatCurrency,
  formatMileage,
  formatShortDate,
  VERDICT_LABELS,
} from '../utils/format';
import {
  MAX_BACKUP_BYTES,
  MAX_NICKNAME_LENGTH,
  MAX_SAVED_BUDGETS,
  parseBudgetsBackup,
  serializeBudgetsBackup,
} from '../utils/storage';

interface SavedBudgetsViewProps {
  budgets: SavedBudget[];
  comparedIds: Set<string>;
  comparatorLimitReached: boolean;
  onOpenBudget: (budget: SavedBudget) => void;
  onAddToComparator: (budget: SavedBudget) => void;
  onExportBudgetPdf: (budget: SavedBudget) => void;
  onUpdateNickname: (budgetId: string, nickname: string) => void;
  onDeleteBudget: (budgetId: string) => void;
  onImportBudgets: (imported: SavedBudget[]) => {
    addedCount: number;
    skippedDuplicates: number;
    truncatedByLimit: number;
  };
  onNewEvaluation: () => void;
}

export function SavedBudgetsView({
  budgets,
  comparedIds,
  comparatorLimitReached,
  onOpenBudget,
  onAddToComparator,
  onExportBudgetPdf,
  onUpdateNickname,
  onDeleteBudget,
  onImportBudgets,
  onNewEvaluation,
}: SavedBudgetsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNickname, setEditingNickname] = useState('');
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  function startEditing(budget: SavedBudget) {
    setEditingId(budget.id);
    setEditingNickname(budget.nickname);
  }

  function commitNickname(budgetId: string) {
    onUpdateNickname(budgetId, editingNickname);
    setEditingId(null);
    setEditingNickname('');
  }

  function handleExportBackup() {
    if (budgets.length === 0) return;
    const json = serializeBudgetsBackup(budgets);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `autojusto-orcamentos-${dateStamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setBackupFeedback({
      type: 'success',
      message: `Backup com ${budgets.length} ${budgets.length === 1 ? 'orçamento' : 'orçamentos'} salvo no seu aparelho.`,
    });
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    // Rejeita arquivo acima do limite ANTES de carregar em memória com file.text()
    if (file.size > MAX_BACKUP_BYTES) {
      setBackupFeedback({
        type: 'error',
        message: 'O arquivo de backup ultrapassa o limite de segurança de 1 MB.',
      });
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseBudgetsBackup(text);
      if (!parsed.ok) {
        setBackupFeedback({ type: 'error', message: parsed.error });
        return;
      }

      const mergeResult = onImportBudgets(parsed.budgets);
      const parts: string[] = [];
      if (mergeResult.addedCount > 0) {
        parts.push(
          `${mergeResult.addedCount} ${mergeResult.addedCount === 1 ? 'orçamento importado' : 'orçamentos importados'}`,
        );
      }
      if (mergeResult.skippedDuplicates > 0) {
        parts.push(`${mergeResult.skippedDuplicates} já existiam`);
      }
      if (mergeResult.truncatedByLimit > 0) {
        parts.push(`${mergeResult.truncatedByLimit} não couberam no limite de ${MAX_SAVED_BUDGETS}`);
      }

      setBackupFeedback({
        type: 'success',
        message:
          parts.length > 0
            ? `Importação concluída: ${parts.join(', ')}.`
            : 'Todos os orçamentos desse backup já estavam salvos aqui.',
      });
    } catch {
      setBackupFeedback({
        type: 'error',
        message:
          'Não foi possível ler o arquivo selecionado. Escolha um arquivo de backup salvo pelo AutoJusto.',
      });
    }
  }

  return (
    <div className="panel-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Meus Orçamentos ({budgets.length}/{MAX_SAVED_BUDGETS})
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-on-background sm:text-4xl">
            Suas pesquisas salvas no navegador
          </h1>
          <p className="mt-1.5 text-sm text-surface-on-variant">
            Guarde os veículos que chamaram atenção, dê apelidos para lembrar da loja e faça uma
            cópia de segurança quando quiser.
          </p>
        </div>

        {/* Barra de utilidades estilo WhatsApp: Fazer backup / Restaurar backup + InfoPopover (!) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={budgets.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded border border-outline-variant bg-surface-bright px-3.5 py-2 text-xs font-semibold text-on-background hover:border-primary hover:bg-primary-95/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Fazer backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="sr-only"
            aria-label="Selecionar arquivo de backup do AutoJusto"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded border border-outline-variant bg-surface-bright px-3.5 py-2 text-xs font-semibold text-primary hover:border-primary hover:bg-primary-95/40"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Restaurar backup</span>
          </button>

          <InfoPopover label="Como funciona o backup de orçamentos" align="right">
            <p>
              O backup salva seus orçamentos em um arquivo leve no seu aparelho para guardar ou
              levar para outro celular ou computador.
            </p>
            <p>
              Para restaurar, escolha o arquivo salvo anteriormente (formato técnico{' '}
              <code className="font-numeric rounded bg-surface-low px-1 py-0.5 text-[11px] text-on-background">
                .json
              </code>{' '}
              gerado pelo AutoJusto, sem dados pessoais).
            </p>
          </InfoPopover>
        </div>
      </div>

      {backupFeedback && (
        <div
          role={backupFeedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-md border p-3.5 text-sm ${
            backupFeedback.type === 'error'
              ? 'border-error/35 bg-error-container text-error-on-container'
              : 'border-success/35 bg-success-container text-success-on-container'
          }`}
        >
          {backupFeedback.type === 'error' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          )}
          <span>{backupFeedback.message}</span>
        </div>
      )}

      {budgets.length === 0 ? (
        <section className="rounded-lg border border-outline-variant bg-surface-bright p-6 text-center sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-95 text-primary">
            <Bookmark className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold text-on-background">
            Nenhum orçamento salvo ainda
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-surface-on-variant">
            Depois de avaliar um carro ou moto, clique em <strong>Salvar orçamento</strong> para
            guardar o laudo completo (inclusive o Dossiê IA) com privacidade total no seu navegador.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onNewEvaluation}
              className="inline-flex min-h-[44px] items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-primary-on hover:bg-primary-on-container"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Avaliar primeiro veículo</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-4">
          {budgets.map((budget) => {
            const { evaluation, inputSnapshot, dossier, nickname } = budget;
            const isMoto =
              (evaluation.vehicle.vehicle_type ?? inputSnapshot.vehicle_type ?? 'cars') ===
              'motorcycles';
            const inComparator = comparedIds.has(budget.id);
            const isEditing = editingId === budget.id;
            const hasReadyDossier = dossier?.status === 'ready' && Boolean(dossier.dossier);

            return (
              <article
                key={budget.id}
                className="rounded-lg border border-outline-variant bg-surface-bright p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-95 px-2.5 py-0.5 font-semibold text-primary-on-container">
                        {isMoto ? (
                          <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Car className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isMoto ? 'Moto' : 'Carro'}</span>
                      </span>

                      {hasReadyDossier && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-container/60 px-2.5 py-0.5 font-semibold text-tertiary-on-container">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          <span>Dossiê IA incluído</span>
                        </span>
                      )}

                      <span className="font-numeric text-surface-on-variant">
                        Salvo em {formatShortDate(budget.savedAt)}
                      </span>
                    </div>

                    {nickname && !isEditing && (
                      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-primary">
                        {nickname}
                      </p>
                    )}

                    <h2 className="mt-1 font-display text-2xl font-semibold leading-snug text-on-background">
                      {evaluation.vehicle.brand} {evaluation.vehicle.model}{' '}
                      <span className="font-numeric text-primary">
                        {evaluation.vehicle.model_year}
                      </span>
                    </h2>

                    <p className="mt-1 text-xs text-surface-on-variant">
                      <span className="font-numeric">
                        {formatMileage(inputSnapshot.mileage_km)}
                      </span>{' '}
                      · {inputSnapshot.uf} · FIPE{' '}
                      <span className="font-numeric">{evaluation.vehicle.fipe_code}</span>
                    </p>

                    {isEditing && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editingNickname}
                          maxLength={MAX_NICKNAME_LENGTH}
                          onChange={(e) => setEditingNickname(e.target.value)}
                          placeholder="Ex.: Fazer azul loja do centro"
                          aria-label="Editar apelido do orçamento"
                          className="min-h-[40px] flex-1 rounded border border-primary bg-surface-lowest px-3 py-1.5 text-sm text-on-background focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <button
                          type="button"
                          onClick={() => commitNickname(budget.id)}
                          className="min-h-[40px] rounded bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-on hover:bg-primary-on-container"
                        >
                          Salvar apelido
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[40px] rounded border border-outline-variant bg-surface-low px-3 py-1.5 text-xs font-semibold text-surface-on-variant"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Resumo de preço */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:w-[340px]">
                    <div className="rounded bg-surface-low p-3">
                      <p className="text-[11px] text-surface-on-variant">Pedido</p>
                      <p className="font-numeric mt-0.5 text-sm font-semibold text-on-background">
                        {evaluation.opportunity
                          ? formatCurrency(evaluation.opportunity.asking_price_brl)
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded border border-primary/25 bg-primary-95/50 p-3">
                      <p className="text-[11px] font-medium text-primary-on-container">Ideal</p>
                      <p className="font-numeric mt-0.5 text-sm font-semibold text-primary-on-container">
                        {formatCurrency(evaluation.fair_price.ideal_brl)}
                      </p>
                    </div>
                    <div className="col-span-2 rounded bg-surface-low p-3 sm:col-span-1">
                      <p className="text-[11px] text-surface-on-variant">Veredito</p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-on-background">
                        {evaluation.opportunity
                          ? evaluation.opportunity.label ||
                            VERDICT_LABELS[evaluation.opportunity.verdict]
                          : 'Referência FIPE'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Ações do orçamento */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenBudget(budget)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-primary px-3.5 py-2 text-xs font-semibold text-primary-on hover:bg-primary-on-container"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Abrir laudo</span>
                  </button>

                  {inComparator ? (
                    <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-success/35 bg-success-container px-3 py-2 text-xs font-semibold text-success-on-container">
                      <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      <span>No comparador ✓</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddToComparator(budget)}
                      disabled={comparatorLimitReached}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-on-background hover:border-primary hover:bg-primary-95/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Comparar</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onExportBudgetPdf(budget)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-primary hover:border-primary hover:bg-primary-95/40"
                  >
                    <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gerar PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEditing(budget)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-surface-on-variant hover:bg-surface-container hover:text-on-background"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Apelido</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteBudget(budget.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-error hover:bg-error-container"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Excluir</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
