import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '../services/api';
import type { FipeItem, VehicleType } from '../types/api';
import type { VehicleFormDraft } from '../types/form';

function normalizeLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface UseFipeCascadeOptions {
  vehicleType: VehicleType;
  brandCode: string;
  modelCode: string;
  updateDraft: (patch: Partial<VehicleFormDraft>) => void;
}

export interface UseFipeCascadeResult {
  brands: FipeItem[];
  models: FipeItem[];
  years: FipeItem[];
  loadingBrands: boolean;
  loadingModels: boolean;
  loadingYears: boolean;
  brandsError: string | null;
  modelsError: string | null;
  yearsError: string | null;
  retryBrands: () => void;
  retryModels: () => void;
  retryYears: () => void;
  resetForVehicleTypeChange: () => void;
  resetForBrandChange: () => void;
  resetForModelChange: () => void;
  resetForFormClear: () => void;
  queueAutoSwitchHints: (hints: {
    brandHint: string | null;
    modelHint: string | null;
    modelYear: number | null;
  }) => void;
  matchLoadedBrandAndQueueHints: (hints: {
    brandHint: string | null;
    modelHint: string | null;
    modelYear: number | null;
  }) => string | null;
}

/**
 * Encapsula o carregamento em cascata da Tabela FIPE (Marca -> Modelo -> Ano),
 * incluindo retry individual, preservação de rascunho já selecionado e
 * pré-seleção automática a partir das pistas extraídas no modo "Colar Anúncio".
 */
function formatFipeYearOption(item: FipeItem): FipeItem {
  const trimmed = item.name.trim();
  if (item.code.startsWith('32000-') || /^32000\b/.test(trimmed)) {
    const fuel = trimmed.replace(/^32000\b[\s\-·]*/, '').trim();
    return {
      ...item,
      name: fuel ? `0 km (Novo) · ${fuel}` : '0 km (Novo)',
    };
  }
  return item;
}

export function useFipeCascade({
  vehicleType,
  brandCode,
  modelCode,
  updateDraft,
}: UseFipeCascadeOptions): UseFipeCascadeResult {
  const [brands, setBrands] = useState<FipeItem[]>([]);
  const [models, setModels] = useState<FipeItem[]>([]);
  const [years, setYears] = useState<FipeItem[]>([]);

  const [loadingBrands, setLoadingBrands] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);

  const [brandsError, setBrandsError] = useState<string | null>(null);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [yearsError, setYearsError] = useState<string | null>(null);

  const [brandsReloadKey, setBrandsReloadKey] = useState(0);
  const [modelsReloadKey, setModelsReloadKey] = useState(0);
  const [yearsReloadKey, setYearsReloadKey] = useState(0);

  const [pendingBrandHint, setPendingBrandHint] = useState<string | null>(null);
  const [pendingModelHint, setPendingModelHint] = useState<string | null>(null);
  const [pendingYearHint, setPendingYearHint] = useState<number | null>(null);

  // 1. Carrega marcas FIPE de acordo com o tipo selecionado (cars | motorcycles)
  useEffect(() => {
    const controller = new AbortController();
    setLoadingBrands(true);
    setBrandsError(null);

    api
      .fetchFipeBrands(vehicleType, controller.signal)
      .then((response) => {
        setBrands(response.items);
        if (pendingBrandHint) {
          const targetBrand = normalizeLookup(pendingBrandHint);
          const matchedBrand = response.items.find((brand) => {
            const nameNorm = normalizeLookup(brand.name);
            return (
              nameNorm === targetBrand ||
              nameNorm.includes(targetBrand) ||
              targetBrand.includes(nameNorm)
            );
          });
          if (matchedBrand) {
            updateDraft({ brandCode: matchedBrand.code, modelCode: '', yearCode: '' });
          }
          setPendingBrandHint(null);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setBrandsError(
          error instanceof ApiClientError
            ? error.message
            : 'Não foi possível carregar as marcas da FIPE.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingBrands(false);
      });

    return () => controller.abort();
    // pendingBrandHint é consumido intencionalmente após troca automática de tipo no Colar Anúncio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleType, brandsReloadKey]);

  // 2. Carrega modelos quando a marca está definida — SEM apagar modelCode/yearCode preservados no rascunho
  useEffect(() => {
    if (!brandCode) {
      setModels([]);
      setYears([]);
      setModelsError(null);
      return;
    }

    const controller = new AbortController();
    setLoadingModels(true);
    setModelsError(null);

    api
      .fetchFipeModels(brandCode, vehicleType, controller.signal)
      .then((response) => {
        setModels(response.items);
        if (pendingModelHint) {
          const hintNorm = normalizeLookup(pendingModelHint);
          const matchedModel = response.items.find((item) =>
            normalizeLookup(item.name).includes(hintNorm),
          );
          if (matchedModel) {
            updateDraft({ modelCode: matchedModel.code, yearCode: '' });
          }
          setPendingModelHint(null);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setModelsError(
          error instanceof ApiClientError
            ? error.message
            : 'Não foi possível carregar os modelos desta marca.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingModels(false);
      });

    return () => controller.abort();
    // pendingModelHint é consumido intencionalmente quando o usuário usa Colar Anúncio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandCode, vehicleType, modelsReloadKey]);

  // 3. Carrega anos quando marca e modelo estão definidos — SEM apagar yearCode preservado no rascunho
  useEffect(() => {
    if (!brandCode || !modelCode) {
      setYears([]);
      setYearsError(null);
      return;
    }

    const controller = new AbortController();
    setLoadingYears(true);
    setYearsError(null);

    api
      .fetchFipeYears(brandCode, modelCode, vehicleType, controller.signal)
      .then((response) => {
        const formattedYears = response.items.map(formatFipeYearOption);
        setYears(formattedYears);
        if (pendingYearHint) {
          const yearStr = String(pendingYearHint);
          const matchedYear = formattedYears.find((item) => item.name.includes(yearStr));
          if (matchedYear) {
            updateDraft({ yearCode: matchedYear.code });
          }
          setPendingYearHint(null);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setYearsError(
          error instanceof ApiClientError
            ? error.message
            : 'Não foi possível carregar os anos deste modelo.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingYears(false);
      });

    return () => controller.abort();
    // pendingYearHint é consumido intencionalmente quando o usuário usa Colar Anúncio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandCode, modelCode, vehicleType, yearsReloadKey]);

  const retryBrands = useCallback(() => setBrandsReloadKey((k) => k + 1), []);
  const retryModels = useCallback(() => setModelsReloadKey((k) => k + 1), []);
  const retryYears = useCallback(() => setYearsReloadKey((k) => k + 1), []);

  const resetForVehicleTypeChange = useCallback(() => {
    setPendingBrandHint(null);
    setPendingModelHint(null);
    setPendingYearHint(null);
    setBrands([]);
    setModels([]);
    setYears([]);
  }, []);

  const resetForBrandChange = useCallback(() => {
    setPendingBrandHint(null);
    setPendingModelHint(null);
    setPendingYearHint(null);
    setModels([]);
    setYears([]);
  }, []);

  const resetForModelChange = useCallback(() => {
    setPendingYearHint(null);
    setYears([]);
  }, []);

  const resetForFormClear = useCallback(() => {
    setPendingBrandHint(null);
    setPendingModelHint(null);
    setPendingYearHint(null);
    setModels([]);
    setYears([]);
  }, []);

  const queueAutoSwitchHints = useCallback(
    (hints: { brandHint: string | null; modelHint: string | null; modelYear: number | null }) => {
      setBrands([]);
      setModels([]);
      setYears([]);
      if (hints.brandHint) setPendingBrandHint(hints.brandHint);
      if (hints.modelHint) setPendingModelHint(hints.modelHint);
      if (hints.modelYear) setPendingYearHint(hints.modelYear);
    },
    [],
  );

  const matchLoadedBrandAndQueueHints = useCallback(
    (hints: {
      brandHint: string | null;
      modelHint: string | null;
      modelYear: number | null;
    }): string | null => {
      if (!hints.brandHint || brands.length === 0) return null;
      const targetBrand = normalizeLookup(hints.brandHint);
      const matchedBrand = brands.find((brand) => {
        const nameNorm = normalizeLookup(brand.name);
        return (
          nameNorm === targetBrand ||
          nameNorm.includes(targetBrand) ||
          targetBrand.includes(nameNorm)
        );
      });
      if (!matchedBrand) return null;
      if (hints.modelHint) setPendingModelHint(hints.modelHint);
      if (hints.modelYear) setPendingYearHint(hints.modelYear);
      return matchedBrand.code;
    },
    [brands],
  );

  return {
    brands,
    models,
    years,
    loadingBrands,
    loadingModels,
    loadingYears,
    brandsError,
    modelsError,
    yearsError,
    retryBrands,
    retryModels,
    retryYears,
    resetForVehicleTypeChange,
    resetForBrandChange,
    resetForModelChange,
    resetForFormClear,
    queueAutoSwitchHints,
    matchLoadedBrandAndQueueHints,
  };
}
