import { useCallback, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bike,
  Calculator,
  Car,
  ClipboardPaste,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { AdPastePanel } from '../components/AdPastePanel';
import { InfoPopover } from '../components/InfoPopover';
import { SearchableSelect } from '../components/SearchableSelect';
import { useFipeCascade } from '../hooks/useFipeCascade';
import {
  BRAZILIAN_UFS,
  type EvaluationRequest,
  type InspectionFlag,
  type InspectionStatus,
  type UF,
  type VehicleType,
} from '../types/api';
import {
  createInitialFormDraft,
  hasFormDraftData,
  type VehicleFormDraft,
} from '../types/form';
import { parseAdTextLocally } from '../utils/adParser';
import {
  CONDITION_OPTIONS,
  INSPECTION_FLAG_OPTIONS,
  INSPECTION_STATUS_OPTIONS,
  parseBrlInput,
  UF_NAMES,
} from '../utils/format';
import { clearFormDraft, loadFormDraft, saveFormDraft } from '../utils/storage';

interface VehicleInputViewProps {
  draft?: VehicleFormDraft;
  onDraftChange?: (nextDraft: VehicleFormDraft) => void;
  onResetDraft?: () => void;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmitEvaluation: (request: EvaluationRequest) => Promise<void>;
}

export function VehicleInputView({
  draft: controlledDraft,
  onDraftChange,
  onResetDraft,
  isSubmitting,
  submitError,
  onSubmitEvaluation,
}: VehicleInputViewProps) {
  // Suporta uso controlado (via App.tsx) e stand-alone (sincronizado com sessionStorage)
  const [internalDraft, setInternalDraft] = useState<VehicleFormDraft>(() => loadFormDraft());
  const draft = controlledDraft ?? internalDraft;
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const updateDraft = useCallback(
    (patch: Partial<VehicleFormDraft>) => {
      const next: VehicleFormDraft = { ...draftRef.current, ...patch };
      draftRef.current = next;
      if (onDraftChange) {
        onDraftChange(next);
      } else {
        setInternalDraft(next);
        saveFormDraft(next);
      }
    },
    [onDraftChange],
  );

  const [autoSwitchedNotice, setAutoSwitchedNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fipe = useFipeCascade({
    vehicleType: draft.vehicleType,
    brandCode: draft.brandCode,
    modelCode: draft.modelCode,
    updateDraft,
  });

  const isMotorcycle = draft.vehicleType === 'motorcycles';

  function handleVehicleTypeChange(nextType: VehicleType) {
    if (nextType === draft.vehicleType) return;
    fipe.resetForVehicleTypeChange();
    setAutoSwitchedNotice(null);
    setValidationError(null);
    // Limpa apenas a seleção FIPE; preserva KM, UF, preço pedido, conservação e histórico
    updateDraft({
      vehicleType: nextType,
      brandCode: '',
      modelCode: '',
      yearCode: '',
    });
  }

  function handleBrandChange(nextCode: string) {
    fipe.resetForBrandChange();
    updateDraft({ brandCode: nextCode, modelCode: '', yearCode: '' });
  }

  function handleModelChange(nextCode: string) {
    fipe.resetForModelChange();
    updateDraft({ modelCode: nextCode, yearCode: '' });
  }

  function handleYearChange(nextCode: string) {
    updateDraft({ yearCode: nextCode });
  }

  function handleResetClick() {
    fipe.resetForFormClear();
    setAutoSwitchedNotice(null);
    setValidationError(null);

    if (onResetDraft) {
      onResetDraft();
    } else {
      clearFormDraft();
      const fresh = createInitialFormDraft();
      draftRef.current = fresh;
      setInternalDraft(fresh);
    }
  }

  function handleParseAd() {
    const result = parseAdTextLocally(draft.adText);
    setValidationError(null);
    setAutoSwitchedNotice(null);

    const patch: Partial<VehicleFormDraft> = {
      adExtraction: result,
    };

    if (result.askingPriceBrl !== null) {
      patch.askingPriceInput = String(Math.round(result.askingPriceBrl));
    }
    if (result.mileageKm !== null) {
      patch.mileageInput = String(result.mileageKm);
    }
    if (result.uf) {
      patch.uf = result.uf;
    }
    if (result.historyHints.singleOwner) patch.singleOwner = true;
    if (result.historyHints.dealershipService) patch.revisionsUpToDate = true;
    if (result.historyHints.hasManualSpareKey) patch.manualAndSpareKey = true;

    if (result.suggestedInspectionFlags.length > 0) {
      patch.inspectionStatus = 'aprovado_com_apontamentos';
      patch.inspectionFlags = result.suggestedInspectionFlags;
    }

    // Se o anúncio indica claramente outro tipo de veículo (ex.: moto colada no modo Carros),
    // alterna automaticamente e pré-seleciona a marca assim que a lista FIPE desse tipo carregar.
    if (result.detectedVehicleType && result.detectedVehicleType !== draft.vehicleType) {
      patch.vehicleType = result.detectedVehicleType;
      patch.brandCode = '';
      patch.modelCode = '';
      patch.yearCode = '';
      fipe.queueAutoSwitchHints({
        brandHint: result.brandHint,
        modelHint: result.modelHint,
        modelYear: result.modelYear,
      });
      setAutoSwitchedNotice(
        result.detectedVehicleType === 'motorcycles'
          ? 'Identificamos um anúncio de moto e ajustamos o modo para Motos automaticamente.'
          : 'Identificamos um anúncio de carro e ajustamos o modo para Carros automaticamente.',
      );
    } else {
      const matchedBrandCode = fipe.matchLoadedBrandAndQueueHints({
        brandHint: result.brandHint,
        modelHint: result.modelHint,
        modelYear: result.modelYear,
      });
      if (matchedBrandCode) {
        patch.brandCode = matchedBrandCode;
        patch.modelCode = '';
        patch.yearCode = '';
      }
    }

    updateDraft(patch);
  }

  function handleInspectionStatusChange(nextStatus: InspectionStatus) {
    if (nextStatus === 'nao_feito' || nextStatus === 'aprovado') {
      updateDraft({ inspectionStatus: nextStatus, inspectionFlags: [] });
    } else {
      updateDraft({ inspectionStatus: nextStatus });
    }
  }

  function handleToggleFlag(flag: InspectionFlag) {
    const nextFlags = draft.inspectionFlags.includes(flag)
      ? draft.inspectionFlags.filter((item) => item !== flag)
      : [...draft.inspectionFlags, flag];
    updateDraft({ inspectionFlags: nextFlags });
  }

  function parseNumericInput(raw: string): number | null {
    const digits = raw.replace(/[^\d]/g, '');
    if (!digits) return null;
    const num = Number(digits);
    return Number.isFinite(num) ? num : null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setValidationError(null);

    if (!draft.brandCode || !draft.modelCode || !draft.yearCode) {
      setValidationError(
        'Escolha marca, modelo e ano na Tabela FIPE antes de calcular o valor justo.',
      );
      return;
    }

    const mileageKm = parseNumericInput(draft.mileageInput);
    if (mileageKm === null || mileageKm < 0 || mileageKm > 1_500_000) {
      setValidationError('Informe uma quilometragem válida entre 0 e 1.500.000 km.');
      return;
    }

    const trimmedAskingPrice = draft.askingPriceInput.trim();
    const askingPriceBrl = trimmedAskingPrice ? parseBrlInput(trimmedAskingPrice) : null;
    if (
      trimmedAskingPrice &&
      (askingPriceBrl === null || askingPriceBrl < 1000 || askingPriceBrl > 10000000)
    ) {
      setValidationError('Se informar o preço pedido, use um valor entre R$ 1.000 e R$ 10.000.000.');
      return;
    }

    const showFlags =
      draft.inspectionStatus === 'aprovado_com_apontamentos' ||
      draft.inspectionStatus === 'reprovado';

    await onSubmitEvaluation({
      vehicle_type: draft.vehicleType,
      brand_code: draft.brandCode,
      model_code: draft.modelCode,
      year_code: draft.yearCode,
      asking_price_brl: askingPriceBrl,
      mileage_km: mileageKm,
      uf: draft.uf,
      condition: draft.condition,
      history: {
        single_owner: draft.singleOwner,
        dealership_service: draft.revisionsUpToDate,
        has_manual_spare_key: draft.manualAndSpareKey,
      },
      inspection: {
        status: draft.inspectionStatus,
        flags: showFlags ? draft.inspectionFlags : [],
      },
    });
  }

  const showInspectionFlags =
    draft.inspectionStatus === 'aprovado_com_apontamentos' ||
    draft.inspectionStatus === 'reprovado';
  const hasDraftChanges = hasFormDraftData(draft);

  return (
    <div className="panel-enter space-y-6">
      {/* Título acessível sem empurrar os controles abaixo da dobra no smartphone */}
      <h1 className="sr-only">Descubra o preço em 30 segundos</h1>

      {/* Card principal do formulário */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mx-auto max-w-4xl rounded-lg border border-outline-variant bg-surface-bright p-4 sm:p-7"
      >
        {/* Seletor segmentado Carros | Motos + InfoPopover discreto */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
              Tipo de veículo
            </span>
            <InfoPopover label="Sobre a avaliação do AutoJusto" align="left">
              <p>
                Cruzamos a Tabela FIPE oficial com quilometragem, estado de conservação e laudo
                cautelar para você saber quanto vale pagar em carros e motos, com total
                transparência.
              </p>
            </InfoPopover>
          </div>
          <div
            role="group"
            aria-label="Tipo de veículo"
            className="grid w-full grid-cols-2 gap-1.5 rounded-full border border-outline-variant bg-surface-low p-1 sm:w-auto sm:min-w-[260px]"
          >
            <button
              type="button"
              aria-pressed={draft.vehicleType === 'cars'}
              onClick={() => handleVehicleTypeChange('cars')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                draft.vehicleType === 'cars'
                  ? 'btn-glass-primary'
                  : 'text-surface-on-variant hover:text-on-background'
              }`}
            >
              <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Carros</span>
            </button>

            <button
              type="button"
              aria-pressed={draft.vehicleType === 'motorcycles'}
              onClick={() => handleVehicleTypeChange('motorcycles')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                draft.vehicleType === 'motorcycles'
                  ? 'btn-glass-primary'
                  : 'text-surface-on-variant hover:text-on-background'
              }`}
            >
              <Bike className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Motos</span>
            </button>
          </div>
        </div>

        {/* Abas: Buscar na FIPE | Colar Anúncio */}
        <div
          role="tablist"
          aria-label="Forma de informar o veículo"
          className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-md bg-surface-low p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={draft.inputMode === 'fipe'}
            onClick={() => updateDraft({ inputMode: 'fipe' })}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold sm:text-sm ${
              draft.inputMode === 'fipe'
                ? 'bg-surface-bright text-primary shadow-sm ring-1 ring-outline-variant'
                : 'text-surface-on-variant hover:text-on-background'
            }`}
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Buscar na FIPE</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={draft.inputMode === 'paste'}
            onClick={() => updateDraft({ inputMode: 'paste' })}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold sm:text-sm ${
              draft.inputMode === 'paste'
                ? 'bg-surface-bright text-primary shadow-sm ring-1 ring-outline-variant'
                : 'text-surface-on-variant hover:text-on-background'
            }`}
          >
            <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Colar Anúncio</span>
          </button>
        </div>

        {/* Bloco da aba Colar Anúncio */}
        {draft.inputMode === 'paste' && (
          <AdPastePanel
            adText={draft.adText}
            adExtraction={draft.adExtraction}
            vehicleType={draft.vehicleType}
            isMotorcycle={isMotorcycle}
            autoSwitchedNotice={autoSwitchedNotice}
            onAdTextChange={(nextText) => updateDraft({ adText: nextText })}
            onParseAd={handleParseAd}
          />
        )}

        {/* 1. Seleção do Veículo na Tabela FIPE */}
        <fieldset className="mt-4 space-y-3.5 sm:mt-5 sm:space-y-4">
          <legend className="sr-only">1. Qual é o veículo? (Tabela FIPE)</legend>

          <div className="flex items-center justify-between gap-2">
            <span
              aria-hidden="true"
              className="min-w-0 text-[11px] font-semibold uppercase leading-tight tracking-wide text-surface-on-variant sm:text-sm"
            >
              1. Qual é o veículo? (Tabela FIPE)
            </span>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleResetClick}
                disabled={!hasDraftChanges}
                className={`inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[36px] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
                  hasDraftChanges
                    ? 'border-outline-variant bg-surface-bright text-on-background hover:border-primary hover:bg-primary-95/50 hover:text-primary'
                    : 'cursor-not-allowed border-outline-variant/60 bg-surface-low text-outline/60'
                }`}
              >
                <RotateCcw className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>Limpar pesquisa</span>
              </button>

              <InfoPopover label="Como funciona a limpeza da pesquisa" align="right">
                <p>
                  Seus dados continuam salvos ao navegar entre as telas. Toque em{' '}
                  <strong className="font-semibold text-on-background">Limpar pesquisa</strong> para
                  começar outro veículo.
                </p>
              </InfoPopover>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <SearchableSelect
              id="fipe-brand"
              label="Marca"
              placeholder="Selecione a marca"
              searchPlaceholder={
                isMotorcycle
                  ? 'Filtrar marca (ex.: Honda, Yamaha)...'
                  : 'Filtrar marca (ex.: Fiat, VW)...'
              }
              items={fipe.brands}
              value={draft.brandCode}
              onChange={handleBrandChange}
              loading={fipe.loadingBrands}
              error={fipe.brandsError}
              onRetry={fipe.retryBrands}
            />

            <SearchableSelect
              id="fipe-model"
              label="Modelo e versão"
              placeholder={draft.brandCode ? 'Selecione o modelo' : 'Escolha a marca primeiro'}
              searchPlaceholder={
                isMotorcycle
                  ? 'Filtrar modelo (ex.: Fazer, CG, XRE)...'
                  : 'Filtrar modelo (ex.: Polo, Onix)...'
              }
              items={fipe.models}
              value={draft.modelCode}
              onChange={handleModelChange}
              disabled={!draft.brandCode}
              loading={fipe.loadingModels}
              error={fipe.modelsError}
              onRetry={fipe.retryModels}
            />

            <SearchableSelect
              id="fipe-year"
              label="Ano / combustível"
              placeholder={draft.modelCode ? 'Selecione o ano' : 'Escolha o modelo primeiro'}
              items={fipe.years}
              value={draft.yearCode}
              onChange={handleYearChange}
              disabled={!draft.modelCode}
              loading={fipe.loadingYears}
              error={fipe.yearsError}
              onRetry={fipe.retryYears}
              showFilterThreshold={12}
            />
          </div>
        </fieldset>

        {/* 2. Preço pedido, KM e UF */}
        <fieldset className="mt-7 space-y-4 border-t border-outline-variant pt-6">
          <legend className="text-sm font-semibold uppercase tracking-wide text-surface-on-variant">
            2. Dados do anúncio e localização
          </legend>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="asking-price" className="text-sm font-medium text-on-background">
                Preço pedido{' '}
                <span className="text-xs font-normal text-surface-on-variant">(opcional)</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-surface-on-variant">
                  R$
                </span>
                <input
                  id="asking-price"
                  type="text"
                  inputMode="decimal"
                  value={draft.askingPriceInput}
                  onChange={(event) =>
                    updateDraft({ askingPriceInput: event.target.value.replace(/[^\d.,]/g, '') })
                  }
                  placeholder="0,00"
                  className="font-numeric min-h-[44px] w-full rounded border border-outline-variant bg-surface-lowest py-2.5 pl-10 pr-3 text-sm text-on-background placeholder:text-outline/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <span className="text-xs text-surface-on-variant">
                Se preencher, mostramos o Termômetro de Oportunidade.
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="mileage-km" className="text-sm font-medium text-on-background">
                Quilometragem (km)
              </label>
              <input
                id="mileage-km"
                type="text"
                inputMode="numeric"
                required
                value={draft.mileageInput}
                onChange={(event) =>
                  updateDraft({ mileageInput: event.target.value.replace(/[^\d.]/g, '') })
                }
                placeholder="0"
                className="font-numeric min-h-[44px] w-full rounded border border-outline-variant bg-surface-lowest px-3 py-2.5 text-sm text-on-background placeholder:text-outline/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <span className="text-xs text-surface-on-variant">
                {isMotorcycle
                  ? 'Comparada à média de 9.000 km/ano para motos.'
                  : 'Comparada à média de 13.500 km/ano.'}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="vehicle-uf" className="text-sm font-medium text-on-background">
                Estado (UF)
              </label>
              <select
                id="vehicle-uf"
                value={draft.uf}
                onChange={(event) => updateDraft({ uf: event.target.value as UF })}
                className="min-h-[44px] w-full rounded border border-outline-variant bg-surface-lowest px-3 py-2.5 text-sm text-on-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {BRAZILIAN_UFS.map((code) => (
                  <option key={code} value={code}>
                    {code} — {UF_NAMES[code]}
                  </option>
                ))}
              </select>
              <span className="text-xs text-surface-on-variant">
                Ajusta liquidez regional e calcula o IPVA.
              </span>
            </div>
          </div>
        </fieldset>

        {/* 3. Estado de conservação */}
        <fieldset className="mt-7 space-y-3 border-t border-outline-variant pt-6">
          <legend className="text-sm font-semibold uppercase tracking-wide text-surface-on-variant">
            3. Estado de conservação
          </legend>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {CONDITION_OPTIONS.map((opt) => {
              const isSelected = draft.condition === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateDraft({ condition: opt.value })}
                  className={`flex min-h-[60px] flex-col items-start justify-center rounded-md border px-3.5 py-2.5 text-left ${
                    isSelected
                      ? 'border-primary bg-primary-95 text-primary-on-container ring-1 ring-primary/30'
                      : 'border-outline-variant bg-surface-lowest text-on-background hover:bg-surface-low'
                  }`}
                >
                  <span className="text-sm font-semibold">{opt.label}</span>
                  <span className="mt-0.5 text-xs opacity-80">{opt.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 4. Histórico documentado */}
        <fieldset className="mt-7 space-y-3 border-t border-outline-variant pt-6">
          <legend className="text-sm font-semibold uppercase tracking-wide text-surface-on-variant">
            4. {isMotorcycle ? 'Histórico da moto' : 'Histórico do veículo'}
          </legend>

          <div className="flex flex-wrap gap-2.5">
            {(
              [
                {
                  id: 'single-owner',
                  label: 'Único dono',
                  checked: draft.singleOwner,
                  onToggle: () => updateDraft({ singleOwner: !draft.singleOwner }),
                },
                {
                  id: 'dealership-service',
                  label: 'Revisões em dia / concessionária',
                  checked: draft.revisionsUpToDate,
                  onToggle: () => updateDraft({ revisionsUpToDate: !draft.revisionsUpToDate }),
                },
                {
                  id: 'manual-key',
                  label: 'Possui manual e chave reserva',
                  checked: draft.manualAndSpareKey,
                  onToggle: () => updateDraft({ manualAndSpareKey: !draft.manualAndSpareKey }),
                },
              ] as const
            ).map((toggle) => (
              <button
                key={toggle.id}
                type="button"
                role="switch"
                aria-checked={toggle.checked}
                onClick={toggle.onToggle}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${
                  toggle.checked
                    ? 'border-primary bg-primary text-primary-on'
                    : 'border-outline-variant bg-surface-low text-on-background hover:bg-surface-container'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    toggle.checked ? 'bg-primary-on' : 'bg-outline/50'
                  }`}
                />
                <span>{toggle.label}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {/* 5. Laudo Cautelar */}
        <fieldset className="mt-7 space-y-3 border-t border-outline-variant pt-6">
          <legend className="text-sm font-semibold uppercase tracking-wide text-surface-on-variant">
            5. Laudo cautelar e apontamentos
          </legend>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {INSPECTION_STATUS_OPTIONS.map((opt) => {
              const isSelected = draft.inspectionStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleInspectionStatusChange(opt.value)}
                  className={`flex min-h-[60px] flex-col items-start justify-center rounded-md border px-3.5 py-2.5 text-left ${
                    isSelected
                      ? 'border-primary bg-primary-95 text-primary-on-container ring-1 ring-primary/30'
                      : 'border-outline-variant bg-surface-lowest text-on-background hover:bg-surface-low'
                  }`}
                >
                  <span className="text-sm font-semibold">{opt.label}</span>
                  <span className="mt-0.5 text-xs opacity-80">{opt.description}</span>
                </button>
              );
            })}
          </div>

          {showInspectionFlags && (
            <div className="mt-3 rounded-md border border-warning/30 bg-warning-container/50 p-4 panel-enter">
              <p className="text-xs font-semibold text-warning-on-container">
                Marque os apontamentos encontrados no laudo (ou mencionados no anúncio):
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {INSPECTION_FLAG_OPTIONS.map((flagOpt) => {
                  const isChecked = draft.inspectionFlags.includes(flagOpt.value);
                  const displayLabel =
                    isMotorcycle && flagOpt.value === 'retoque_pintura'
                      ? 'Retoque / carenagem'
                      : flagOpt.label;

                  return (
                    <label
                      key={flagOpt.value}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded border px-3 py-2 text-xs font-medium ${
                        isChecked
                          ? 'border-warning bg-surface-bright text-on-background'
                          : 'border-outline-variant bg-surface-bright/70 text-surface-on-variant hover:bg-surface-bright'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleFlag(flagOpt.value)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-on-background">
                          {displayLabel}
                        </span>
                        <span className="text-[11px] text-surface-on-variant">
                          {flagOpt.impactHint}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </fieldset>

        {/* Mensagens de erro de validação ou API */}
        {(validationError || submitError) && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-md border border-error/35 bg-error-container p-4 text-sm text-error-on-container"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
            <span>{validationError || submitError}</span>
          </div>
        )}

        {/* Botão principal */}
        <div className="mt-7 flex flex-col items-stretch justify-between gap-3 border-t border-outline-variant pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-surface-on-variant">
            Resultado na hora com faixa justa, alertas de risco, custos iniciais e dossiê do modelo.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-glass-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg px-6 py-3 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Calculando faixa justa...</span>
              </>
            ) : (
              <>
                <Calculator className="h-5 w-5" aria-hidden="true" />
                <span>{isMotorcycle ? 'Avaliar moto' : 'Avaliar veículo'}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* 3 Cards de Confiança no rodapé */}
      <section
        aria-label="Diferenciais do AutoJusto"
        className="mx-auto grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="rounded-lg border border-outline-variant bg-surface-bright p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-95 text-primary">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-on-background">Tabela FIPE oficial</h2>
          <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
            Consultamos a referência atualizada do mês para carros e motos e mostramos a tendência
            recente de preço.
          </p>
        </div>

        <div className="rounded-lg border border-outline-variant bg-surface-bright p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-95 text-primary">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-on-background">
            Cada ajuste explicado passo a passo
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
            Nada de caixa-preta: você vê em reais e em percentual o peso da KM, conservação e laudo.
          </p>
        </div>

        <div className="rounded-lg border border-outline-variant bg-surface-bright p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-95 text-primary">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-on-background">
            Privacidade por padrão
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
            Sem pedir telefone ou CPF. Anúncios colados, checklist e comparador ficam protegidos no
            seu navegador.
          </p>
        </div>
      </section>
    </div>
  );
}
