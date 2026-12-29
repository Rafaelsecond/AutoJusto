import { useCallback, useMemo, useState } from 'react';
import type { DossierResponse, EvaluationResponse, SavedComparisonItem } from '../types/api';
import type { PrintReportJob, ReportVehicleEntry, SavedBudget } from '../types/budget';
import {
  isInComparison,
  isInSavedBudgets,
  loadChecklistProgress,
  loadComparisons,
  loadSavedBudgets,
  MAX_COMPARISON_ITEMS,
  MAX_SAVED_BUDGETS,
  mergeImportedBudgets,
  removeComparison,
  removeSavedBudget,
  saveBudget,
  saveComparison,
  updateBudgetDossier,
  updateBudgetNickname,
  updateComparisonDossier,
} from '../utils/storage';

interface UseSavedLibraryOptions {
  triggerToast: (message: string) => void;
}

/**
 * Gerencia a biblioteca local do usuário: Comparador (até 4 veículos),
 * Meus Orçamentos salvos, importação de backups e exportação de relatórios PDF.
 */
export function useSavedLibrary({ triggerToast }: UseSavedLibraryOptions) {
  const [comparisons, setComparisons] = useState<SavedComparisonItem[]>(() => loadComparisons());
  const [savedBudgets, setSavedBudgets] = useState<SavedBudget[]>(() => loadSavedBudgets());
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [printJob, setPrintJob] = useState<PrintReportJob | null>(null);

  const syncDossierToLibrary = useCallback(
    (evaluationId: string, dossier: DossierResponse) => {
      setSavedBudgets(updateBudgetDossier(evaluationId, dossier));
      setComparisons(updateComparisonDossier(evaluationId, dossier));
    },
    [],
  );

  const startPrintJob = useCallback(
    async (job: PrintReportJob) => {
      setPrintJob(job);
      try {
        // Code-splitting sob demanda: carrega jsPDF + autoTable somente quando o usuário exporta PDF
        const { downloadPdfReport } = await import('../utils/pdfGenerator');
        const filename = downloadPdfReport(job);
        triggerToast(`PDF gerado: ${filename}`);
      } catch {
        triggerToast('Não foi possível gerar o PDF agora. Tente novamente.');
      }
    },
    [triggerToast],
  );

  const buildReportEntry = useCallback(
    (
      evaluation: EvaluationResponse,
      inputSnapshot: SavedComparisonItem['inputSnapshot'],
      dossier: DossierResponse | null,
      nickname?: string,
    ): ReportVehicleEntry => {
      const budgetMatch = savedBudgets.find((b) => b.id === evaluation.evaluation_id);
      const resolvedDossier = dossier ?? budgetMatch?.dossier ?? null;
      const resolvedNickname = nickname ?? budgetMatch?.nickname ?? '';

      return {
        id: evaluation.evaluation_id,
        nickname: resolvedNickname,
        evaluation,
        dossier: resolvedDossier,
        inputSnapshot,
        checkedChecklistIds: loadChecklistProgress(evaluation.evaluation_id).checkedIds,
      };
    },
    [savedBudgets],
  );

  const addToComparator = useCallback(
    (
      evaluation: EvaluationResponse,
      inputSnapshot: SavedComparisonItem['inputSnapshot'],
      dossier: DossierResponse | null,
    ) => {
      const result = saveComparison({
        id: evaluation.evaluation_id,
        savedAt: new Date().toISOString(),
        inputSnapshot,
        evaluation,
        dossier,
      });

      setComparisons(result.items);
      if (result.added) {
        triggerToast('Veículo adicionado ao Comparador!');
      } else if (result.reason === 'limit') {
        triggerToast(`O comparador aceita até ${MAX_COMPARISON_ITEMS} veículos por vez.`);
      }
    },
    [triggerToast],
  );

  const addBudgetToComparator = useCallback(
    (budget: SavedBudget) => {
      const result = saveComparison({
        id: budget.id,
        savedAt: new Date().toISOString(),
        inputSnapshot: budget.inputSnapshot,
        evaluation: budget.evaluation,
        dossier: budget.dossier,
      });
      setComparisons(result.items);
      if (result.added) {
        triggerToast('Orçamento enviado ao Comparador!');
      } else if (result.reason === 'limit') {
        triggerToast(`O comparador aceita até ${MAX_COMPARISON_ITEMS} veículos por vez.`);
      }
    },
    [triggerToast],
  );

  const removeFromComparator = useCallback(
    (evaluationId: string) => {
      setComparisons(removeComparison(evaluationId));
      triggerToast('Veículo removido do Comparador.');
    },
    [triggerToast],
  );

  const saveCurrentBudget = useCallback(
    (
      evaluation: EvaluationResponse,
      inputSnapshot: SavedComparisonItem['inputSnapshot'],
      dossier: DossierResponse | null,
      nickname: string,
    ) => {
      const result = saveBudget({
        id: evaluation.evaluation_id,
        savedAt: new Date().toISOString(),
        nickname,
        evaluation,
        dossier,
        inputSnapshot,
      });

      setSavedBudgets(result.items);
      if (result.saved) {
        triggerToast(
          result.updated
            ? 'Orçamento atualizado em Meus Orçamentos!'
            : 'Orçamento salvo em Meus Orçamentos!',
        );
      } else if (result.reason === 'limit') {
        triggerToast(`Você atingiu o limite de ${MAX_SAVED_BUDGETS} orçamentos salvos.`);
      }
    },
    [triggerToast],
  );

  const updateNickname = useCallback(
    (budgetId: string, nickname: string) => {
      setSavedBudgets(updateBudgetNickname(budgetId, nickname));
      triggerToast('Apelido atualizado!');
    },
    [triggerToast],
  );

  const deleteBudget = useCallback(
    (budgetId: string) => {
      setSavedBudgets(removeSavedBudget(budgetId));
      triggerToast('Orçamento excluído.');
    },
    [triggerToast],
  );

  const importBudgets = useCallback((imported: SavedBudget[]) => {
    const result = mergeImportedBudgets(imported);
    setSavedBudgets(result.items);
    return result;
  }, []);

  const exportCurrentPdf = useCallback(
    (
      evaluation: EvaluationResponse,
      inputSnapshot: SavedComparisonItem['inputSnapshot'],
      dossier: DossierResponse | null,
    ) => {
      const entry = buildReportEntry(evaluation, inputSnapshot, dossier);
      void startPrintJob({
        mode: 'single',
        item: entry,
        issuedAt: new Date().toISOString(),
      });
    },
    [buildReportEntry, startPrintJob],
  );

  const exportBudgetPdf = useCallback(
    (budget: SavedBudget) => {
      const entry = buildReportEntry(
        budget.evaluation,
        budget.inputSnapshot,
        budget.dossier,
        budget.nickname,
      );
      void startPrintJob({
        mode: 'single',
        item: entry,
        issuedAt: new Date().toISOString(),
      });
    },
    [buildReportEntry, startPrintJob],
  );

  const exportUnifiedPdf = useCallback(
    (selectedItems: SavedComparisonItem[]) => {
      if (selectedItems.length === 0) return;
      const entries = selectedItems.map((item) =>
        buildReportEntry(item.evaluation, item.inputSnapshot, item.dossier ?? null),
      );
      setIsExportModalOpen(false);
      void startPrintJob(
        entries.length === 1
          ? { mode: 'single', item: entries[0], issuedAt: new Date().toISOString() }
          : { mode: 'comparison', items: entries, issuedAt: new Date().toISOString() },
      );
    },
    [buildReportEntry, startPrintJob],
  );

  const exportSingleFromComparator = useCallback(
    (item: SavedComparisonItem) => {
      const entry = buildReportEntry(item.evaluation, item.inputSnapshot, item.dossier ?? null);
      void startPrintJob({
        mode: 'single',
        item: entry,
        issuedAt: new Date().toISOString(),
      });
    },
    [buildReportEntry, startPrintJob],
  );

  const nicknamesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const budget of savedBudgets) {
      if (budget.nickname) map[budget.id] = budget.nickname;
    }
    return map;
  }, [savedBudgets]);

  const comparedIdsSet = useMemo(() => new Set(comparisons.map((c) => c.id)), [comparisons]);

  const checkInComparator = useCallback(
    (evaluationId: string) => isInComparison(evaluationId, comparisons),
    [comparisons],
  );

  const checkInSavedBudgets = useCallback(
    (evaluationId: string) => isInSavedBudgets(evaluationId, savedBudgets),
    [savedBudgets],
  );

  const findSavedBudget = useCallback(
    (evaluationId: string) => savedBudgets.find((b) => b.id === evaluationId),
    [savedBudgets],
  );

  return {
    comparisons,
    savedBudgets,
    comparedIdsSet,
    nicknamesById,
    isExportModalOpen,
    setIsExportModalOpen,
    printJob,
    syncDossierToLibrary,
    addToComparator,
    addBudgetToComparator,
    removeFromComparator,
    saveCurrentBudget,
    updateNickname,
    deleteBudget,
    importBudgets,
    exportCurrentPdf,
    exportBudgetPdf,
    exportUnifiedPdf,
    exportSingleFromComparator,
    checkInComparator,
    checkInSavedBudgets,
    findSavedBudget,
  };
}
