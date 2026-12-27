import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { HowItWorksModal } from './components/HowItWorksModal';
import { PageNavBar, type PageNavAction } from './components/PageNavBar';
import { getTotalChecklistCount, getValidChecklistIds } from './data/checklistItems';
import { ChecklistView } from './pages/ChecklistView';
import { ComparatorView } from './pages/ComparatorView';
import { EvaluationResultView } from './pages/EvaluationResultView';
import { VehicleInputView } from './pages/VehicleInputView';
import { api, ApiClientError } from './services/api';
import type {
  AppView,
  DossierResponse,
  EvaluationRequest,
  EvaluationResponse,
  SavedComparisonItem,
} from './types/api';
import { createInitialFormDraft, type VehicleFormDraft } from './types/form';
import {
  clearFormDraft,
  isInComparison,
  loadChecklistProgress,
  loadComparisons,
  loadFormDraft,
  loadLastEvaluation,
  MAX_COMPARISON_ITEMS,
  removeComparison,
  saveComparison,
  saveFormDraft,
  saveLastEvaluation,
} from './utils/storage';

export function App() {
  const initialStored = useMemo(() => loadLastEvaluation(), []);

  const [currentView, setCurrentView] = useState<AppView>('input');
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);

  // Rascunho persistido do formulário na sessão (não perde dados ao navegar entre telas)
  const [formDraft, setFormDraft] = useState<VehicleFormDraft>(() => loadFormDraft());

  const [currentEvaluation, setCurrentEvaluation] = useState<EvaluationResponse | null>(
    initialStored?.evaluation ?? null,
  );
  const [currentInputSnapshot, setCurrentInputSnapshot] = useState<
    SavedComparisonItem['inputSnapshot'] | null
  >(initialStored?.inputSnapshot ?? null);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);

  // Velocidade 2: Dossiê IA assíncrono independente
  const [dossierStatus, setDossierStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    'idle',
  );
  const [dossierData, setDossierData] = useState<DossierResponse | null>(null);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const dossierAbortRef = useRef<AbortController | null>(null);

  // Comparador e progresso do checklist (localStorage)
  const [comparisons, setComparisons] = useState<SavedComparisonItem[]>(() => loadComparisons());
  const [checklistCheckedIds, setChecklistCheckedIds] = useState<string[]>(() =>
    initialStored?.evaluation
      ? loadChecklistProgress(initialStored.evaluation.evaluation_id).checkedIds
      : [],
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
    setFormDraft(createInitialFormDraft());
    setEvaluationError(null);
    triggerToast('Pesquisa limpa! Pode escolher outro veículo.');
  }, [triggerToast]);

  const loadDossierForEvaluation = useCallback((evaluation: EvaluationResponse) => {
    dossierAbortRef.current?.abort();
    const controller = new AbortController();
    dossierAbortRef.current = controller;

    setDossierStatus('loading');
    setDossierData(null);
    setDossierError(null);

    api
      .fetchAiDossier(
        {
          vehicle_type: evaluation.vehicle.vehicle_type ?? 'cars',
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
      loadDossierForEvaluation(currentEvaluation);
    }
  }, [currentView, currentEvaluation, dossierStatus, loadDossierForEvaluation]);

  useEffect(() => {
    return () => {
      dossierAbortRef.current?.abort();
    };
  }, []);

  async function handleSubmitEvaluation(request: EvaluationRequest) {
    setIsEvaluating(true);
    setEvaluationError(null);

    try {
      const response = await api.evaluateVehicle(request);
      const snapshot: SavedComparisonItem['inputSnapshot'] = {
        vehicle_type: request.vehicle_type,
        mileage_km: request.mileage_km,
        uf: request.uf,
        condition: request.condition,
        asking_price_brl: request.asking_price_brl,
        inspection_status: request.inspection.status,
        inspection_flags: request.inspection.flags,
      };

      setCurrentEvaluation(response);
      setCurrentInputSnapshot(snapshot);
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
    });

    setComparisons(result.items);
    if (result.added) {
      triggerToast('Veículo adicionado ao Comparador!');
    } else if (result.reason === 'limit') {
      triggerToast(`O comparador aceita até ${MAX_COMPARISON_ITEMS} veículos por vez.`);
    }
  }

  function handleRemoveFromComparator(evaluationId: string) {
    const next = removeComparison(evaluationId);
    setComparisons(next);
    triggerToast('Veículo removido do Comparador.');
  }

  function handleOpenComparisonEvaluation(item: SavedComparisonItem) {
    setCurrentEvaluation(item.evaluation);
    setCurrentInputSnapshot(item.inputSnapshot);
    setChecklistCheckedIds(loadChecklistProgress(item.evaluation.evaluation_id).checkedIds);
    setCurrentView('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    loadDossierForEvaluation(item.evaluation);
  }

  function navigateTo(view: AppView) {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const activeVehicleType =
    currentEvaluation?.vehicle.vehicle_type ?? currentInputSnapshot?.vehicle_type ?? 'cars';

  const chronicIssues = useMemo(
    () => (dossierData?.status === 'ready' ? dossierData.dossier?.chronic_issues ?? [] : []),
    [dossierData],
  );
  const checklistTotalCount = getTotalChecklistCount(chronicIssues, activeVehicleType);
  const checklistCheckedCount = useMemo(() => {
    const validIds = getValidChecklistIds(chronicIssues, activeVehicleType);
    return checklistCheckedIds.filter((id) => validIds.has(id)).length;
  }, [checklistCheckedIds, chronicIssues, activeVehicleType]);

  // Configuração da barra discreta ← Voltar / Avançar →
  const navConfig: { back?: PageNavAction; next?: PageNavAction; stepIndicator: string } = (() => {
    switch (currentView) {
      case 'input':
        return {
          back: { label: 'Voltar', disabled: true },
          next: currentEvaluation
            ? { label: 'Avançar para o laudo', onClick: () => navigateTo('result') }
            : comparisons.length > 0
              ? { label: 'Avançar para comparador', onClick: () => navigateTo('comparator') }
              : { label: 'Avançar para o laudo', disabled: true },
          stepIndicator: 'Etapa 1 de 4 · Entrada',
        };
      case 'result':
        return {
          back: { label: 'Voltar para a entrada', onClick: () => navigateTo('input') },
          next: { label: 'Avançar para o checklist', onClick: () => navigateTo('checklist') },
          stepIndicator: 'Etapa 2 de 4 · Laudo Inteligente',
        };
      case 'checklist':
        return {
          back: { label: 'Voltar para o laudo', onClick: () => navigateTo('result') },
          next: { label: 'Avançar para o comparador', onClick: () => navigateTo('comparator') },
          stepIndicator: 'Etapa 3 de 4 · Checklist Presencial',
        };
      case 'comparator':
        return {
          back: currentEvaluation
            ? { label: 'Voltar para o checklist', onClick: () => navigateTo('checklist') }
            : { label: 'Voltar para a entrada', onClick: () => navigateTo('input') },
          next: { label: 'Nova avaliação', onClick: () => navigateTo('input') },
          stepIndicator: 'Etapa 4 de 4 · Comparador',
        };
    }
  })();

  const activeInComparator = currentEvaluation
    ? isInComparison(currentEvaluation.evaluation_id, comparisons)
    : false;

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background">
      <Header
        currentView={currentView}
        comparisonCount={comparisons.length}
        onNavigateHome={() => navigateTo('input')}
        onOpenComparator={() => navigateTo('comparator')}
        onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
      />

      <main className="mx-auto w-full max-w-content flex-1 px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
        <PageNavBar
          back={navConfig.back}
          next={navConfig.next}
          stepIndicator={navConfig.stepIndicator}
        />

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
            dossierStatus={dossierStatus}
            dossierData={dossierData}
            dossierError={dossierError}
            onRetryDossier={() => loadDossierForEvaluation(currentEvaluation)}
            checklistCheckedCount={checklistCheckedCount}
            checklistTotalCount={checklistTotalCount}
            onOpenChecklist={() => navigateTo('checklist')}
          />
        )}

        {currentView === 'checklist' && currentEvaluation && (
          <ChecklistView
            evaluation={currentEvaluation}
            chronicIssues={chronicIssues}
            onProgressChange={() =>
              setChecklistCheckedIds(loadChecklistProgress(currentEvaluation.evaluation_id).checkedIds)
            }
          />
        )}

        {currentView === 'comparator' && (
          <ComparatorView
            items={comparisons}
            onOpenEvaluation={handleOpenComparisonEvaluation}
            onRemoveItem={handleRemoveFromComparator}
            onNewEvaluation={() => navigateTo('input')}
          />
        )}
      </main>

      <footer className="border-t border-outline-variant bg-surface-bright py-5">
        <div className="mx-auto flex w-full max-w-content flex-wrap items-center justify-between gap-2 px-4 text-xs text-surface-on-variant sm:px-6">
          <span>AutoJusto · Avaliação transparente baseada na Tabela FIPE oficial</span>
          <span>Seus anúncios, checklist e comparador ficam salvos apenas no seu navegador</span>
        </div>
      </footer>

      <HowItWorksModal
        isOpen={isHowItWorksOpen}
        onClose={() => setIsHowItWorksOpen(false)}
      />
    </div>
  );
}

export default App;
