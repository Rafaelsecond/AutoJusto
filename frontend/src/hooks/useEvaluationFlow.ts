import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getTotalChecklistCount,
  getValidChecklistIds,
  sortChronicIssues,
} from '../data/checklistItems';
import { api, ApiClientError } from '../services/api';
import type {
  AppView,
  DossierResponse,
  EvaluationRequest,
  EvaluationResponse,
  InspectionFlag,
  InspectionStatus,
  SavedComparisonItem,
  UF,
} from '../types/api';
import { createInitialFormDraft, type VehicleFormDraft } from '../types/form';
import type { DefaultUfPreference } from '../utils/settings';
import {
  clearFormDraft,
  loadChecklistProgress,
  loadFormDraft,
  loadLastEvaluation,
  saveChecklistProgress,
  saveFormDraft,
  saveLastEvaluation,
} from '../utils/storage';

interface UseEvaluationFlowOptions {
  currentView: AppView;
  defaultUf: DefaultUfPreference;
  navigateTo: (view: AppView) => void;
  triggerToast: (message: string) => void;
  onDossierLoaded: (evaluationId: string, dossier: DossierResponse) => void;
}

/**
 * Orquestra o ciclo completo da avaliação ativa: rascunho de entrada,
 * cálculo numérico (Velocidade 1), Dossiê IA assíncrono (Velocidade 2),
 * recálculo in-place de procedência/cautelar e progresso do checklist.
 */
export function useEvaluationFlow({
  currentView,
  defaultUf,
  navigateTo,
  triggerToast,
  onDossierLoaded,
}: UseEvaluationFlowOptions) {
  const initialStored = useMemo(() => loadLastEvaluation(), []);

  const [formDraft, setFormDraft] = useState<VehicleFormDraft>(() =>
    loadFormDraft(defaultUf || 'SP'),
  );
  const [currentEvaluation, setCurrentEvaluation] = useState<EvaluationResponse | null>(
    initialStored?.evaluation ?? null,
  );
  const [currentInputSnapshot, setCurrentInputSnapshot] = useState<
    SavedComparisonItem['inputSnapshot'] | null
  >(initialStored?.inputSnapshot ?? null);
  const [hasSessionEvaluation, setHasSessionEvaluation] = useState(false);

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

  const [checklistCheckedIds, setChecklistCheckedIds] = useState<string[]>(() =>
    initialStored?.evaluation
      ? loadChecklistProgress(initialStored.evaluation.evaluation_id).checkedIds
      : [],
  );

  const handleDraftChange = useCallback((nextDraft: VehicleFormDraft) => {
    setFormDraft(nextDraft);
    saveFormDraft(nextDraft);
  }, []);

  const handleResetFormDraft = useCallback(() => {
    clearFormDraft();
    setFormDraft(createInitialFormDraft('cars', defaultUf || 'SP'));
    setEvaluationError(null);
    triggerToast('Pesquisa limpa! Pode escolher outro veículo.');
  }, [defaultUf, triggerToast]);

  const syncDefaultUfToUntouchedDraft = useCallback((nextUf: UF) => {
    setFormDraft((prev) => {
      if (prev.brandCode || prev.modelCode || prev.yearCode) return prev;
      const nextDraft = { ...prev, uf: nextUf };
      saveFormDraft(nextDraft);
      return nextDraft;
    });
  }, []);

  const loadDossierForEvaluation = useCallback(
    (
      evaluation: EvaluationResponse,
      fallbackVehicleType?: SavedComparisonItem['inputSnapshot']['vehicle_type'],
    ) => {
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
          onDossierLoaded(evaluation.evaluation_id, response);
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
    },
    [onDossierLoaded],
  );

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

  const handleSubmitEvaluation = useCallback(
    async (request: EvaluationRequest) => {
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

        navigateTo('result');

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
    },
    [loadDossierForEvaluation, navigateTo],
  );

  const openStoredVehicle = useCallback(
    (
      evaluation: EvaluationResponse,
      inputSnapshot: SavedComparisonItem['inputSnapshot'],
      storedDossier?: DossierResponse | null,
    ) => {
      dossierAbortRef.current?.abort();
      setCurrentEvaluation(evaluation);
      setCurrentInputSnapshot(inputSnapshot);
      setHasSessionEvaluation(true);
      setChecklistCheckedIds(loadChecklistProgress(evaluation.evaluation_id).checkedIds);
      navigateTo('result');

      if (storedDossier?.status === 'ready' && storedDossier.dossier) {
        setDossierData(storedDossier);
        setDossierError(null);
        setDossierStatus('loaded');
      } else {
        loadDossierForEvaluation(evaluation, inputSnapshot.vehicle_type);
      }
    },
    [loadDossierForEvaluation, navigateTo],
  );

  const handleUpdateEvaluationInspection = useCallback(
    async (status: InspectionStatus, flags: InspectionFlag[]) => {
      if (!currentEvaluation || !currentInputSnapshot) return;

      const cleanFlags =
        status === 'aprovado_com_apontamentos' || status === 'reprovado' ? flags : [];

      // Usa EXCLUSIVAMENTE os códigos FIPE salvos no snapshot deste veículo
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

        // Atualiza o laudo in-place preservando o Dossiê IA já carregado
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
    },
    [
      checklistCheckedIds,
      currentEvaluation,
      currentInputSnapshot,
      formDraft,
      handleDraftChange,
      navigateTo,
      triggerToast,
    ],
  );

  const openInputWithMode = useCallback(
    (mode: 'fipe' | 'paste') => {
      handleDraftChange({ ...formDraft, inputMode: mode });
      navigateTo('input');
    },
    [formDraft, handleDraftChange, navigateTo],
  );

  const refreshChecklistProgress = useCallback(() => {
    if (!currentEvaluation) return;
    setChecklistCheckedIds(loadChecklistProgress(currentEvaluation.evaluation_id).checkedIds);
  }, [currentEvaluation]);

  const retryDossier = useCallback(() => {
    if (!currentEvaluation) return;
    loadDossierForEvaluation(currentEvaluation, currentInputSnapshot?.vehicle_type);
  }, [currentEvaluation, currentInputSnapshot?.vehicle_type, loadDossierForEvaluation]);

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

  return {
    formDraft,
    handleDraftChange,
    handleResetFormDraft,
    syncDefaultUfToUntouchedDraft,
    currentEvaluation,
    currentInputSnapshot,
    hasSessionEvaluation,
    isEvaluating,
    isRecalculatingInspection,
    evaluationError,
    dossierStatus,
    dossierData,
    dossierError,
    retryDossier,
    chronicIssues,
    checklistCheckedCount,
    checklistTotalCount,
    refreshChecklistProgress,
    handleSubmitEvaluation,
    openStoredVehicle,
    handleUpdateEvaluationInspection,
    openInputWithMode,
  };
}
