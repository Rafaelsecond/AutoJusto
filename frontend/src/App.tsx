import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { ExportPdfModal } from './components/ExportPdfModal';
import { Header } from './components/Header';
import { HomeMenuOverlay, type HomeMenuDestination } from './components/HomeMenuOverlay';
import { HowItWorksModal } from './components/HowItWorksModal';
import { PageNavBar, type PageNavAction } from './components/PageNavBar';
import { WelcomeSplash } from './components/WelcomeSplash';
import {
  getTotalChecklistCount,
  getValidChecklistIds,
  sortChronicIssues,
} from './data/checklistItems';
import { useAppSettings } from './hooks/useAppSettings';
import { usePwaInstall } from './hooks/usePwaInstall';
import type { AppSettingKey, AppSettings } from './utils/settings';
import { ChecklistView } from './pages/ChecklistView';
import { ComparatorView } from './pages/ComparatorView';
import { EvaluationResultView } from './pages/EvaluationResultView';
import { VehicleInputView } from './pages/VehicleInputView';

const GuideView = lazy(() =>
  import('./pages/GuideView').then((module) => ({ default: module.GuideView })),
);
const PrintableReport = lazy(() =>
  import('./components/PrintableReport').then((module) => ({ default: module.PrintableReport })),
);
const SavedBudgetsView = lazy(() =>
  import('./pages/SavedBudgetsView').then((module) => ({ default: module.SavedBudgetsView })),
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((module) => ({ default: module.SettingsModal })),
);
import { api, ApiClientError } from './services/api';
import type {
  AppView,
  DossierResponse,
  EvaluationRequest,
  EvaluationResponse,
  InspectionFlag,
  InspectionStatus,
  SavedComparisonItem,
} from './types/api';
import type { PrintReportJob, ReportVehicleEntry, SavedBudget } from './types/budget';
import { createInitialFormDraft, type VehicleFormDraft } from './types/form';
import {
  clearFormDraft,
  isInComparison,
  isInSavedBudgets,
  loadChecklistProgress,
  loadComparisons,
  loadFormDraft,
  loadLastEvaluation,
  loadSavedBudgets,
  MAX_COMPARISON_ITEMS,
  MAX_SAVED_BUDGETS,
  mergeImportedBudgets,
  removeComparison,
  removeSavedBudget,
  saveBudget,
  saveChecklistProgress,
  saveComparison,
  saveFormDraft,
  saveLastEvaluation,
  updateBudgetDossier,
  updateBudgetNickname,
  updateComparisonDossier,
} from './utils/storage';

const SPLASH_SEEN_KEY = 'autojusto:splash_seen:v1';
const INITIAL_SPLASH_MS = 2300;
const REPEAT_SPLASH_MS = 1250;

function getInitialSplashDuration(): number {
  try {
    const alreadySeen = window.sessionStorage.getItem(SPLASH_SEEN_KEY) === '1';
    window.sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    return alreadySeen ? REPEAT_SPLASH_MS : INITIAL_SPLASH_MS;
  } catch {
    return INITIAL_SPLASH_MS;
  }
}

export function App() {
  const initialStored = useMemo(() => loadLastEvaluation(), []);

  const [splashTrigger] = useState<{ id: number; durationMs: number }>(() => ({
    id: 1,
    durationMs: getInitialSplashDuration(),
  }));
  const [isHomeMenuOpen, setIsHomeMenuOpen] = useState<boolean>(
    () => import.meta.env.MODE !== 'test',
  );
  const [hasEnteredApp, setHasEnteredApp] = useState(false);
  const [hasSessionEvaluation, setHasSessionEvaluation] = useState(false);
  const {
    settings: appSettings,
    modifiedCount: modifiedSettingsCount,
    updateSetting: updateAppSetting,
    resetSetting: resetAppSetting,
    resetAllSettings: resetAllAppSettings,
  } = useAppSettings();

  const [currentView, setCurrentView] = useState<AppView>('input');
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Rascunho persistido do formulário na sessão (não perde dados ao navegar entre telas)
  const [formDraft, setFormDraft] = useState<VehicleFormDraft>(() =>
    loadFormDraft(appSettings.defaultUf || 'SP'),
  );

  const [currentEvaluation, setCurrentEvaluation] = useState<EvaluationResponse | null>(
    initialStored?.evaluation ?? null,
  );
  const [currentInputSnapshot, setCurrentInputSnapshot] = useState<
    SavedComparisonItem['inputSnapshot'] | null
  >(initialStored?.inputSnapshot ?? null);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isRecalculatingInspection, setIsRecalculatingInspection] = useState(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);

  // Velocidade 2: Dossiê IA assíncrono independente
  const [dossierStatus, setDossierStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    'idle',
  );
  const [dossierData, setDossierData] = useState<DossierResponse | null>(null);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const dossierAbortRef = useRef<AbortController | null>(null);

  // Comparador, Meus Orçamentos e progresso do checklist (localStorage)
  const [comparisons, setComparisons] = useState<SavedComparisonItem[]>(() => loadComparisons());
  const [savedBudgets, setSavedBudgets] = useState<SavedBudget[]>(() => loadSavedBudgets());
  const [checklistCheckedIds, setChecklistCheckedIds] = useState<string[]>(() =>
    initialStored?.evaluation
      ? loadChecklistProgress(initialStored.evaluation.evaluation_id).checkedIds
      : [],
  );

  // Job ativo de impressão / exportação PDF (mantido também para Ctrl+P)
  const [printJob, setPrintJob] = useState<PrintReportJob | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const { canInstall, installApp } = usePwaInstall();

  const triggerToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleDraftChange = useCallback((nextDraft: VehicleFormDraft) => {
    setFormDraft(nextDraft);
    saveFormDraft(nextDraft);
  }, []);

  const handleResetFormDraft = useCallback(() => {
    clearFormDraft();
    setFormDraft(createInitialFormDraft('cars', appSettings.defaultUf || 'SP'));
    setEvaluationError(null);
    triggerToast('Pesquisa limpa! Pode escolher outro veículo.');
  }, [appSettings.defaultUf, triggerToast]);

  const handleUpdateSetting = useCallback(
    <K extends AppSettingKey>(key: K, value: AppSettings[K]) => {
      updateAppSetting(key, value);
      if (key === 'defaultUf') {
        const nextUf = value as AppSettings['defaultUf'];
        if (nextUf) {
          setFormDraft((prev) => {
            if (prev.brandCode || prev.modelCode || prev.yearCode) return prev;
            const nextDraft = { ...prev, uf: nextUf };
            saveFormDraft(nextDraft);
            return nextDraft;
          });
        }
      }
    },
    [updateAppSetting],
  );

  const handleResetSetting = useCallback(
    <K extends AppSettingKey>(key: K) => {
      resetAppSetting(key);
      if (key === 'defaultUf') {
        setFormDraft((prev) => {
          if (prev.brandCode || prev.modelCode || prev.yearCode) return prev;
          const nextDraft = { ...prev, uf: 'SP' as const };
          saveFormDraft(nextDraft);
          return nextDraft;
        });
      }
    },
    [resetAppSetting],
  );

  const handleResetAllSettings = useCallback(() => {
    resetAllAppSettings();
    setFormDraft((prev) => {
      if (prev.brandCode || prev.modelCode || prev.yearCode) return prev;
      const nextDraft = { ...prev, uf: 'SP' as const };
      saveFormDraft(nextDraft);
      return nextDraft;
    });
    triggerToast('Configurações restauradas para o padrão.');
  }, [resetAllAppSettings, triggerToast]);

  const loadDossierForEvaluation = useCallback(
    (evaluation: EvaluationResponse, fallbackVehicleType?: SavedComparisonItem['inputSnapshot']['vehicle_type']) => {
      dossierAbortRef.current?.abort();
      const controller = new AbortController();
      dossierAbortRef.current = controller;

      setDossierStatus('loading');
      setDossierData(null);
      setDossierError(null);

      api
        .fetchAiDossier(
          {
            vehicle_type: evaluation.vehicle.vehicle_type ?? fallbackVehicleType ?? 'cars',
            fipe_code: evaluation.vehicle.fipe_code,
            brand: evaluation.vehicle.brand,
            model: evaluation.vehicle.model,
            model_year: evaluation.vehicle.model_year,
            fuel: evaluation.vehicle.fuel,
          },
          controller.signal,
        )
      .then((response) => {
        if (controller.signal.aborted) return;
        setDossierData(response);
        setDossierStatus('loaded');

        // Sincroniza automaticamente o dossiê recém-carregado com Orçamentos e Comparador se já salvos
        setSavedBudgets(updateBudgetDossier(evaluation.evaluation_id, response));
        setComparisons(updateComparisonDossier(evaluation.evaluation_id, response));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setDossierError(
          error instanceof ApiClientError
            ? error.message
            : 'Não foi possível carregar o dossiê por IA agora.',
        );
        setDossierStatus('error');
      });
  }, []);

  useEffect(() => {
    if (currentView === 'result' && currentEvaluation && dossierStatus === 'idle') {
      loadDossierForEvaluation(currentEvaluation, currentInputSnapshot?.vehicle_type);
    }
  }, [
    currentView,
    currentEvaluation,
    currentInputSnapshot?.vehicle_type,
    dossierStatus,
    loadDossierForEvaluation,
  ]);

  useEffect(() => {
    return () => {
      dossierAbortRef.current?.abort();
    };
  }, []);

  const startPrintJob = useCallback(
    async (job: PrintReportJob) => {
      setPrintJob(job);
      try {
        // Code-splitting sob demanda: carrega jsPDF + autoTable somente quando o usuário exporta PDF
        const { downloadPdfReport } = await import('./utils/pdfGenerator');
        const filename = downloadPdfReport(job);
        triggerToast(`PDF gerado: ${filename}`);
      } catch {
        triggerToast('Não foi possível gerar o PDF agora. Tente novamente.');
      }
    },
    [triggerToast],
  );

  function buildReportEntry(
    evaluation: EvaluationResponse,
    inputSnapshot: SavedComparisonItem['inputSnapshot'],
    dossier: DossierResponse | null,
    nickname?: string,
  ): ReportVehicleEntry {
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
  }

  async function handleSubmitEvaluation(request: EvaluationRequest) {
    setIsEvaluating(true);
    setEvaluationError(null);

    try {
      const response = await api.evaluateVehicle(request);
      const snapshot: SavedComparisonItem['inputSnapshot'] = {
        vehicle_type: request.vehicle_type,
        brand_code: request.brand_code,
        model_code: request.model_code,
        year_code: request.year_code,
        history: request.history,
        mileage_km: request.mileage_km,
        uf: request.uf,
        condition: request.condition,
        asking_price_brl: request.asking_price_brl,
        inspection_status: request.inspection.status,
        inspection_flags: request.inspection.flags,
      };

      setCurrentEvaluation(response);
      setCurrentInputSnapshot(snapshot);
      setHasSessionEvaluation(true);
      setChecklistCheckedIds(loadChecklistProgress(response.evaluation_id).checkedIds);
      saveLastEvaluation({
        evaluation: response,
        inputSnapshot: snapshot,
        savedAt: new Date().toISOString(),
      });

      setCurrentView('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Dispara Velocidade 2 em paralelo sem bloquear a exibição do laudo
      loadDossierForEvaluation(response);
    } catch (error: unknown) {
      setEvaluationError(
        error instanceof ApiClientError
          ? error.message
          : 'Não foi possível concluir a avaliação agora. Tente novamente em instantes.',
      );
    } finally {
      setIsEvaluating(false);
    }
  }

  function handleAddToComparator() {
    if (!currentEvaluation || !currentInputSnapshot) return;

    const result = saveComparison({
      id: currentEvaluation.evaluation_id,
      savedAt: new Date().toISOString(),
      inputSnapshot: currentInputSnapshot,
      evaluation: currentEvaluation,
      dossier: dossierData,
    });

    setComparisons(result.items);
    if (result.added) {
      triggerToast('Veículo adicionado ao Comparador!');
    } else if (result.reason === 'limit') {
      triggerToast(`O comparador aceita até ${MAX_COMPARISON_ITEMS} veículos por vez.`);
    }
  }

  function handleAddBudgetToComparator(budget: SavedBudget) {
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
  }

  function handleRemoveFromComparator(evaluationId: string) {
    const next = removeComparison(evaluationId);
    setComparisons(next);
    triggerToast('Veículo removido do Comparador.');
  }

  function handleSaveCurrentBudget(nickname: string) {
    if (!currentEvaluation || !currentInputSnapshot) return;

    const result = saveBudget({
      id: currentEvaluation.evaluation_id,
      savedAt: new Date().toISOString(),
      nickname,
      evaluation: currentEvaluation,
      dossier: dossierData,
      inputSnapshot: currentInputSnapshot,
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
  }

  function handleUpdateBudgetNickname(budgetId: string, nickname: string) {
    const next = updateBudgetNickname(budgetId, nickname);
    setSavedBudgets(next);
    triggerToast('Apelido atualizado!');
  }

  function handleDeleteBudget(budgetId: string) {
    const next = removeSavedBudget(budgetId);
    setSavedBudgets(next);
    triggerToast('Orçamento excluído.');
  }

  function handleImportBudgets(imported: SavedBudget[]) {
    const result = mergeImportedBudgets(imported);
    setSavedBudgets(result.items);
    return result;
  }

  function openStoredVehicle(
    evaluation: EvaluationResponse,
    inputSnapshot: SavedComparisonItem['inputSnapshot'],
    storedDossier?: DossierResponse | null,
  ) {
    dossierAbortRef.current?.abort();
    setCurrentEvaluation(evaluation);
    setCurrentInputSnapshot(inputSnapshot);
    setHasSessionEvaluation(true);
    setChecklistCheckedIds(loadChecklistProgress(evaluation.evaluation_id).checkedIds);
    setCurrentView('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (storedDossier?.status === 'ready' && storedDossier.dossier) {
      setDossierData(storedDossier);
      setDossierError(null);
      setDossierStatus('loaded');
    } else {
      loadDossierForEvaluation(evaluation, inputSnapshot.vehicle_type);
    }
  }

  function handleOpenComparisonEvaluation(item: SavedComparisonItem) {
    openStoredVehicle(item.evaluation, item.inputSnapshot, item.dossier);
  }

  function handleOpenBudget(budget: SavedBudget) {
    openStoredVehicle(budget.evaluation, budget.inputSnapshot, budget.dossier);
  }

  function handleExportCurrentPdf() {
    if (!currentEvaluation || !currentInputSnapshot) return;
    const entry = buildReportEntry(currentEvaluation, currentInputSnapshot, dossierData);
    startPrintJob({
      mode: 'single',
      item: entry,
      issuedAt: new Date().toISOString(),
    });
  }

  function handleExportBudgetPdf(budget: SavedBudget) {
    const entry = buildReportEntry(
      budget.evaluation,
      budget.inputSnapshot,
      budget.dossier,
      budget.nickname,
    );
    startPrintJob({
      mode: 'single',
      item: entry,
      issuedAt: new Date().toISOString(),
    });
  }

  function handleExportUnifiedPdf(selectedItems: SavedComparisonItem[]) {
    if (selectedItems.length === 0) return;
    const entries = selectedItems.map((item) =>
      buildReportEntry(item.evaluation, item.inputSnapshot, item.dossier ?? null),
    );
    setIsExportModalOpen(false);
    startPrintJob(
      entries.length === 1
        ? { mode: 'single', item: entries[0], issuedAt: new Date().toISOString() }
        : { mode: 'comparison', items: entries, issuedAt: new Date().toISOString() },
    );
  }

  function handleExportSingleFromComparator(item: SavedComparisonItem) {
    const entry = buildReportEntry(item.evaluation, item.inputSnapshot, item.dossier ?? null);
    startPrintJob({
      mode: 'single',
      item: entry,
      issuedAt: new Date().toISOString(),
    });
  }

  const navigateTo = useCallback((view: AppView) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  async function handleUpdateEvaluationInspection(
    status: InspectionStatus,
    flags: InspectionFlag[],
  ) {
    if (!currentEvaluation || !currentInputSnapshot) return;

    const cleanFlags =
      status === 'aprovado_com_apontamentos' || status === 'reprovado' ? flags : [];

    // Usa EXCLUSIVAMENTE os códigos FIPE salvos no snapshot deste veículo (jamais cai para outro veículo em formDraft)
    const activeType =
      currentEvaluation.vehicle.vehicle_type ?? currentInputSnapshot.vehicle_type ?? 'cars';
    const brandCode = currentInputSnapshot.brand_code?.trim() || '';
    const modelCode = currentInputSnapshot.model_code?.trim() || '';
    const yearCode = currentInputSnapshot.year_code?.trim() || '';

    if (!brandCode || !modelCode || !yearCode) {
      handleDraftChange({
        ...formDraft,
        inspectionStatus: status,
        inspectionFlags: cleanFlags,
      });
      navigateTo('input');
      triggerToast(
        'Achados de procedência aplicados ao formulário. Confirme o veículo na FIPE para recalcular.',
      );
      return;
    }

    // Atualiza o rascunho somente quando o formulário atual aponta para o mesmo veículo
    if (
      formDraft.vehicleType === activeType &&
      formDraft.brandCode === brandCode &&
      formDraft.modelCode === modelCode &&
      formDraft.yearCode === yearCode
    ) {
      handleDraftChange({
        ...formDraft,
        inspectionStatus: status,
        inspectionFlags: cleanFlags,
      });
    }

    setIsRecalculatingInspection(true);
    try {
      const historyInput = currentInputSnapshot.history ?? {
        single_owner: false,
        dealership_service: false,
        has_manual_spare_key: false,
      };

      const updatedEvaluation = await api.evaluateVehicle({
        vehicle_type: activeType,
        brand_code: brandCode,
        model_code: modelCode,
        year_code: yearCode,
        asking_price_brl: currentInputSnapshot.asking_price_brl,
        mileage_km: currentInputSnapshot.mileage_km,
        uf: currentInputSnapshot.uf,
        condition: currentInputSnapshot.condition,
        history: historyInput,
        inspection: {
          status,
          flags: cleanFlags,
        },
      });

      const updatedSnapshot: SavedComparisonItem['inputSnapshot'] = {
        ...currentInputSnapshot,
        vehicle_type: activeType,
        brand_code: brandCode,
        model_code: modelCode,
        year_code: yearCode,
        history: historyInput,
        inspection_status: status,
        inspection_flags: cleanFlags,
      };

      // Preserva progresso do Checklist Presencial ao migrar para o novo evaluation_id
      if (checklistCheckedIds.length > 0) {
        const migrated = saveChecklistProgress(
          updatedEvaluation.evaluation_id,
          checklistCheckedIds,
        );
        setChecklistCheckedIds(migrated.checkedIds);
      }

      // Atualiza o laudo in-place preservando o Dossiê IA já carregado (sem refazer chamada à IA)
      setCurrentEvaluation(updatedEvaluation);
      setCurrentInputSnapshot(updatedSnapshot);
      saveLastEvaluation({
        evaluation: updatedEvaluation,
        inputSnapshot: updatedSnapshot,
        savedAt: new Date().toISOString(),
      });

      triggerToast('Laudo e faixa justa atualizados com os dados de procedência!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error: unknown) {
      triggerToast(
        error instanceof ApiClientError
          ? error.message
          : 'Não foi possível recalcular o laudo agora. Tente novamente em instantes.',
      );
    } finally {
      setIsRecalculatingInspection(false);
    }
  }

  function openInputWithMode(mode: 'fipe' | 'paste') {
    handleDraftChange({ ...formDraft, inputMode: mode });
    navigateTo('input');
  }

  const activeVehicleType =
    currentEvaluation?.vehicle.vehicle_type ?? currentInputSnapshot?.vehicle_type ?? 'cars';

  const chronicIssues = useMemo(
    () =>
      dossierData?.status === 'ready'
        ? sortChronicIssues(dossierData.dossier?.chronic_issues ?? [])
        : [],
    [dossierData],
  );
  const checklistTotalCount = getTotalChecklistCount(chronicIssues, activeVehicleType);
  const checklistCheckedCount = useMemo(() => {
    const validIds = getValidChecklistIds(chronicIssues, activeVehicleType);
    return checklistCheckedIds.filter((id) => validIds.has(id)).length;
  }, [checklistCheckedIds, chronicIssues, activeVehicleType]);

  const nicknamesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const budget of savedBudgets) {
      if (budget.nickname) map[budget.id] = budget.nickname;
    }
    return map;
  }, [savedBudgets]);

  // Configuração da barra discreta ← Voltar / Avançar →
  const navConfig: {
    back?: PageNavAction;
    next?: PageNavAction;
    stepIndicator: string;
    compactStepIndicator?: string;
  } = (() => {
    switch (currentView) {
      case 'input':
        return {
          back: {
            label: 'Voltar ao menu',
            compactLabel: 'Menu',
            onClick: () => setIsHomeMenuOpen(true),
          },
          next: currentEvaluation
            ? { label: 'Avançar para o laudo', onClick: () => navigateTo('result') }
            : comparisons.length > 0
              ? { label: 'Avançar para comparador', onClick: () => navigateTo('comparator') }
              : { label: 'Avançar para o laudo', disabled: true },
          stepIndicator: 'Etapa 1 de 4 · Entrada',
          compactStepIndicator: 'Etapa 1 de 4 · Entrada',
        };
      case 'result':
        return {
          back: { label: 'Voltar para a entrada', onClick: () => navigateTo('input') },
          next: { label: 'Avançar para o checklist', onClick: () => navigateTo('checklist') },
          stepIndicator: 'Etapa 2 de 4 · Laudo Inteligente',
          compactStepIndicator: 'Etapa 2 de 4 · Laudo',
        };
      case 'checklist':
        return {
          back: { label: 'Voltar para o laudo', onClick: () => navigateTo('result') },
          next: { label: 'Avançar para o comparador', onClick: () => navigateTo('comparator') },
          stepIndicator: 'Etapa 3 de 4 · Checklist Presencial',
          compactStepIndicator: 'Etapa 3 de 4 · Checklist',
        };
      case 'comparator':
        return {
          back: currentEvaluation
            ? { label: 'Voltar para o checklist', onClick: () => navigateTo('checklist') }
            : { label: 'Voltar para a entrada', onClick: () => navigateTo('input') },
          next: {
            label: 'Nova avaliação',
            compactLabel: 'Nova avaliação',
            emphasis: true,
            onClick: () => navigateTo('input'),
          },
          stepIndicator: 'Etapa 4 de 4 · Comparador',
          compactStepIndicator: 'Etapa 4/4 · Comparador',
        };
      case 'budgets':
        return {
          back: currentEvaluation
            ? { label: 'Voltar para o laudo', onClick: () => navigateTo('result') }
            : { label: 'Voltar para a entrada', onClick: () => navigateTo('input') },
          next: { label: 'Ir para o comparador', onClick: () => navigateTo('comparator') },
          stepIndicator: 'Meus Orçamentos salvos',
          compactStepIndicator: 'Orçamentos salvos',
        };
      case 'guide':
        return {
          back: {
            label: 'Voltar ao menu',
            compactLabel: 'Menu',
            onClick: () => setIsHomeMenuOpen(true),
          },
          next: {
            label: 'Nova avaliação',
            compactLabel: 'Nova avaliação',
            emphasis: true,
            onClick: () => navigateTo('input'),
          },
          stepIndicator: 'Guia prático · Como usar',
          compactStepIndicator: 'Guia prático',
        };
    }
  })();

  const handleNavigateHome = useCallback(() => {
    setIsHomeMenuOpen(true);
  }, []);

  const handleSelectMenuDestination = useCallback(
    (destination: HomeMenuDestination) => {
      setHasEnteredApp(true);
      navigateTo(destination);
    },
    [navigateTo],
  );

  const handleCloseHomeMenu = useCallback(() => {
    setIsHomeMenuOpen(false);
  }, []);

  const activeInComparator = currentEvaluation
    ? isInComparison(currentEvaluation.evaluation_id, comparisons)
    : false;

  const activeSavedBudget = currentEvaluation
    ? savedBudgets.find((b) => b.id === currentEvaluation.evaluation_id)
    : undefined;
  const activeIsSavedBudget = currentEvaluation
    ? isInSavedBudgets(currentEvaluation.evaluation_id, savedBudgets)
    : false;
  const comparedIdsSet = useMemo(() => new Set(comparisons.map((c) => c.id)), [comparisons]);

  return (
    <>
      <WelcomeSplash key={splashTrigger.id} durationMs={splashTrigger.durationMs} />
      <HomeMenuOverlay
        isOpen={isHomeMenuOpen}
        savedBudgetsCount={savedBudgets.length}
        comparisonCount={comparisons.length}
        swipeDestination={hasSessionEvaluation && currentEvaluation ? 'result' : 'input'}
        canDismiss={hasEnteredApp}
        onSelectDestination={handleSelectMenuDestination}
        onCloseComplete={handleCloseHomeMenu}
      />
      <div className="flex min-h-screen flex-col bg-background text-on-background no-print">
        <div data-sticky-chrome="true" className="sticky top-0 z-30 no-print">
          <Header
            currentView={currentView}
            comparisonCount={comparisons.length}
            savedBudgetsCount={savedBudgets.length}
            onNavigateHome={handleNavigateHome}
            onOpenBudgets={() => navigateTo('budgets')}
            onOpenComparator={() => navigateTo('comparator')}
            onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
          <PageNavBar
            back={navConfig.back}
            next={navConfig.next}
            stepIndicator={navConfig.stepIndicator}
            compactStepIndicator={navConfig.compactStepIndicator}
          />
        </div>

        <main className="mx-auto w-full max-w-content flex-1 px-4 pb-12 pt-4 sm:px-6 sm:pt-5">

          {toastMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-md border border-primary/30 bg-primary-95 px-4 py-2.5 text-sm font-medium text-primary-on-container"
            >
              {toastMessage}
            </div>
          )}

          {currentView === 'input' && (
            <VehicleInputView
              draft={formDraft}
              onDraftChange={handleDraftChange}
              onResetDraft={handleResetFormDraft}
              isSubmitting={isEvaluating}
              submitError={evaluationError}
              onSubmitEvaluation={handleSubmitEvaluation}
            />
          )}

          {currentView === 'result' && currentEvaluation && currentInputSnapshot && (
            <EvaluationResultView
              evaluation={currentEvaluation}
              inputSnapshot={currentInputSnapshot}
              isInComparator={activeInComparator}
              comparatorLimitReached={comparisons.length >= MAX_COMPARISON_ITEMS}
              onAddToComparator={handleAddToComparator}
              onOpenComparator={() => navigateTo('comparator')}
              isSavedBudget={activeIsSavedBudget}
              savedBudgetNickname={activeSavedBudget?.nickname ?? ''}
              budgetsLimitReached={savedBudgets.length >= MAX_SAVED_BUDGETS}
              onSaveBudget={handleSaveCurrentBudget}
              onOpenBudgets={() => navigateTo('budgets')}
              onExportPdf={handleExportCurrentPdf}
              dossierStatus={dossierStatus}
              dossierData={dossierData}
              dossierError={dossierError}
              onRetryDossier={() =>
                loadDossierForEvaluation(currentEvaluation, currentInputSnapshot.vehicle_type)
              }
              checklistCheckedCount={checklistCheckedCount}
              checklistTotalCount={checklistTotalCount}
              onOpenChecklist={() => navigateTo('checklist')}
              isRecalculatingInspection={isRecalculatingInspection}
              onUpdateInspection={handleUpdateEvaluationInspection}
            />
          )}

          {currentView === 'checklist' && currentEvaluation && (
            <ChecklistView
              evaluation={currentEvaluation}
              chronicIssues={chronicIssues}
              onProgressChange={() =>
                setChecklistCheckedIds(
                  loadChecklistProgress(currentEvaluation.evaluation_id).checkedIds,
                )
              }
            />
          )}

          {currentView === 'comparator' && (
            <ComparatorView
              items={comparisons}
              currentEvaluation={currentEvaluation}
              currentEvaluationInComparator={activeInComparator}
              onAddCurrentEvaluation={handleAddToComparator}
              onOpenEvaluation={handleOpenComparisonEvaluation}
              onRemoveItem={handleRemoveFromComparator}
              onNewEvaluation={() => navigateTo('input')}
              onOpenExportModal={() => setIsExportModalOpen(true)}
            />
          )}

          {currentView === 'budgets' && (
            <Suspense
              fallback={
                <div className="rounded-lg border border-outline-variant bg-surface-bright p-6 text-sm text-surface-on-variant">
                  Carregando seus orçamentos...
                </div>
              }
            >
              <SavedBudgetsView
                budgets={savedBudgets}
                comparedIds={comparedIdsSet}
                comparatorLimitReached={comparisons.length >= MAX_COMPARISON_ITEMS}
                onOpenBudget={handleOpenBudget}
                onAddToComparator={handleAddBudgetToComparator}
                onExportBudgetPdf={handleExportBudgetPdf}
                onUpdateNickname={handleUpdateBudgetNickname}
                onDeleteBudget={handleDeleteBudget}
                onImportBudgets={handleImportBudgets}
                onNewEvaluation={() => navigateTo('input')}
              />
            </Suspense>
          )}

          {currentView === 'guide' && (
            <Suspense
              fallback={
                <div className="mx-auto max-w-3xl rounded-lg border border-outline-variant bg-surface-bright p-6 text-sm text-surface-on-variant">
                  Carregando guia prático...
                </div>
              }
            >
              <GuideView
                onStartFipe={() => openInputWithMode('fipe')}
                onStartPaste={() => openInputWithMode('paste')}
                onStartNegotiate={() => openInputWithMode('fipe')}
                onOpenComparator={() => navigateTo('comparator')}
                onOpenBudgets={() => navigateTo('budgets')}
              />
            </Suspense>
          )}
        </main>

        <footer className="border-t border-outline-variant bg-surface-bright py-5">
          <div className="mx-auto flex w-full max-w-content flex-wrap items-center justify-between gap-3 px-4 text-xs text-surface-on-variant sm:px-6">
            <span>AutoJusto · Avaliação transparente baseada na Tabela FIPE oficial</span>
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Seus anúncios, orçamentos, checklist e comparador ficam salvos apenas no seu
                navegador
              </span>
              {canInstall && (
                <button
                  type="button"
                  onClick={() => {
                    void installApp().then((accepted) => {
                      if (accepted) triggerToast('AutoJusto instalado no seu dispositivo!');
                    });
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-primary/35 bg-primary-95 px-3 py-1.5 text-xs font-semibold text-primary-on-container hover:border-primary hover:bg-primary hover:text-primary-on focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Instalar app</span>
                </button>
              )}
            </div>
          </div>
        </footer>

        <HowItWorksModal
          isOpen={isHowItWorksOpen}
          onClose={() => setIsHowItWorksOpen(false)}
        />

        {isSettingsOpen && (
          <Suspense fallback={null}>
            <SettingsModal
              isOpen={isSettingsOpen}
              settings={appSettings}
              modifiedCount={modifiedSettingsCount}
              onUpdateSetting={handleUpdateSetting}
              onResetSetting={handleResetSetting}
              onResetAll={handleResetAllSettings}
              onClose={() => setIsSettingsOpen(false)}
            />
          </Suspense>
        )}

        <ExportPdfModal
          isOpen={isExportModalOpen}
          items={comparisons}
          nicknamesById={nicknamesById}
          onClose={() => setIsExportModalOpen(false)}
          onExportUnified={handleExportUnifiedPdf}
          onExportSingle={handleExportSingleFromComparator}
        />
      </div>

      {/* Documento editorial exclusivo para @media print / Salvar como PDF (lazy-loaded) */}
      {printJob !== null && (
        <Suspense fallback={null}>
          <PrintableReport job={printJob} />
        </Suspense>
      )}
    </>
  );
}

export default App;
