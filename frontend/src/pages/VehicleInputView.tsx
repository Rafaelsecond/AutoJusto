import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SearchableSelect } from '../components/SearchableSelect';
import { api, ApiClientError } from '../services/api';
import {
  BRAZILIAN_UFS,
  type EvaluationRequest,
  type FipeItem,
  type InspectionFlag,
  type InspectionStatus,
  type UF,
  type VehicleCondition,
} from '../types/api';
import { parseAdTextLocally, type ParsedAdResult } from '../utils/adParser';
import {
  CONDITION_OPTIONS,
  formatCurrency,
  formatMileage,
  INSPECTION_FLAG_OPTIONS,
  INSPECTION_STATUS_OPTIONS,
  parseBrlInput,
  UF_NAMES,
} from '../utils/format';

interface VehicleInputViewProps {
  isSubmitting: boolean;
  submitError: string | null;
  onSubmitEvaluation: (request: EvaluationRequest) => Promise<void>;
}

type InputTab = 'fipe' | 'paste';

function normalizeLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function VehicleInputView({
  isSubmitting,
  submitError,
  onSubmitEvaluation,
}: VehicleInputViewProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('fipe');

  // Catálogo FIPE em cascata
  const [brands, setBrands] = useState<FipeItem[]>([]);
  const [models, setModels] = useState<FipeItem[]>([]);
  const [years, setYears] = useState<FipeItem[]>([]);

  const [brandCode, setBrandCode] = useState('');
  const [modelCode, setModelCode] = useState('');
  const [yearCode, setYearCode] = useState('');

  const [loadingBrands, setLoadingBrands] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [loadingYears, setLoadingYears] = useState(false);

  const [brandsError, setBrandsError] = useState<string | null>(null);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [yearsError, setYearsError] = useState<string | null>(null);

  const [brandsReloadKey, setBrandsReloadKey] = useState(0);
  const [modelsReloadKey, setModelsReloadKey] = useState(0);
  const [yearsReloadKey, setYearsReloadKey] = useState(0);

  // Modo Colar Anúncio (100% local)
  const [rawAdText, setRawAdText] = useState('');
  const [parsedAd, setParsedAd] = useState<ParsedAdResult | null>(null);
  const [pendingModelHint, setPendingModelHint] = useState<string | null>(null);
  const [pendingYearHint, setPendingYearHint] = useState<number | null>(null);

  // Dados do perfil do carro
  const [askingPriceInput, setAskingPriceInput] = useState('');
  const [mileageInput, setMileageInput] = useState('60000');
  const [uf, setUf] = useState<UF>('SP');
  const [condition, setCondition] = useState<VehicleCondition>('bom');
  const [singleOwner, setSingleOwner] = useState(false);
  const [dealershipService, setDealershipService] = useState(false);
  const [hasManualSpareKey, setHasManualSpareKey] = useState(true);
  const [inspectionStatus, setInspectionStatus] = useState<InspectionStatus>('nao_feito');
  const [inspectionFlags, setInspectionFlags] = useState<InspectionFlag[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  // 1. Carrega marcas FIPE
  useEffect(() => {
    const controller = new AbortController();
    setLoadingBrands(true);
    setBrandsError(null);

    api
      .getFipeBrands(controller.signal)
      .then((response) => {
        setBrands(response.items);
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
  }, [brandsReloadKey]);

  // 2. Carrega modelos quando a marca muda
  useEffect(() => {
    if (!brandCode) {
      setModels([]);
      setModelCode('');
      setYears([]);
      setYearCode('');
      setModelsError(null);
      return;
    }

    const controller = new AbortController();
    setLoadingModels(true);
    setModelsError(null);
    setModelCode('');
    setYears([]);
    setYearCode('');

    api
      .getFipeModels(brandCode, controller.signal)
      .then((response) => {
        setModels(response.items);
        if (pendingModelHint) {
          const hintNorm = normalizeLookup(pendingModelHint);
          const matchedModel = response.items.find((item) =>
            normalizeLookup(item.name).includes(hintNorm),
          );
          if (matchedModel) {
            setModelCode(matchedModel.code);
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
    // pendingModelHint é consumido intencionalmente na troca de marca via Colar Anúncio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandCode, modelsReloadKey]);

  // 3. Carrega anos quando o modelo muda
  useEffect(() => {
    if (!brandCode || !modelCode) {
      setYears([]);
      setYearCode('');
      setYearsError(null);
      return;
    }

    const controller = new AbortController();
    setLoadingYears(true);
    setYearsError(null);
    setYearCode('');

    api
      .getFipeYears(brandCode, modelCode, controller.signal)
      .then((response) => {
        setYears(response.items);
        if (pendingYearHint) {
          const yearStr = String(pendingYearHint);
          const matchedYear = response.items.find((item) => item.name.includes(yearStr));
          if (matchedYear) {
            setYearCode(matchedYear.code);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandCode, modelCode, yearsReloadKey]);

  function handleParseAd() {
    const result = parseAdTextLocally(rawAdText);
    setParsedAd(result);
    setValidationError(null);

    if (result.askingPriceBrl !== null) {
      setAskingPriceInput(String(Math.round(result.askingPriceBrl)));
    }
    if (result.mileageKm !== null) {
      setMileageInput(String(result.mileageKm));
    }
    if (result.uf) {
      setUf(result.uf);
    }
    if (result.historyHints.singleOwner) setSingleOwner(true);
    if (result.historyHints.dealershipService) setDealershipService(true);
    if (result.historyHints.hasManualSpareKey) setHasManualSpareKey(true);

    if (result.suggestedInspectionFlags.length > 0) {
      setInspectionStatus('aprovado_com_apontamentos');
      setInspectionFlags(result.suggestedInspectionFlags);
    }

    // Tenta pré-selecionar a marca na FIPE se já tivermos o catálogo carregado
    if (result.brandHint && brands.length > 0) {
      const targetBrand = normalizeLookup(result.brandHint);
      const matchedBrand = brands.find((brand) => {
        const nameNorm = normalizeLookup(brand.name);
        return (
          nameNorm === targetBrand ||
          nameNorm.includes(targetBrand) ||
          targetBrand.includes(nameNorm)
        );
      });
      if (matchedBrand) {
        if (result.modelHint) setPendingModelHint(result.modelHint);
        if (result.modelYear) setPendingYearHint(result.modelYear);
        setBrandCode(matchedBrand.code);
      }
    }
  }

  function handleInspectionStatusChange(nextStatus: InspectionStatus) {
    setInspectionStatus(nextStatus);
    if (nextStatus === 'nao_feito' || nextStatus === 'aprovado') {
      setInspectionFlags([]);
    }
  }

  function handleToggleFlag(flag: InspectionFlag) {
    setInspectionFlags((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag],
    );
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

    if (!brandCode || !modelCode || !yearCode) {
      setValidationError(
        'Escolha marca, modelo e ano na Tabela FIPE antes de calcular o valor justo.',
      );
      return;
    }

    const mileageKm = parseNumericInput(mileageInput);
    if (mileageKm === null || mileageKm < 0 || mileageKm > 1_500_000) {
      setValidationError('Informe uma quilometragem válida entre 0 e 1.500.000 km.');
      return;
    }

    const trimmedAskingPrice = askingPriceInput.trim();
    const askingPriceBrl = trimmedAskingPrice ? parseBrlInput(trimmedAskingPrice) : null;
    if (
      trimmedAskingPrice &&
      (askingPriceBrl === null || askingPriceBrl < 1000 || askingPriceBrl > 10000000)
    ) {
      setValidationError('Se informar o preço pedido, use um valor entre R$ 1.000 e R$ 10.000.000.');
      return;
    }

    const showFlags =
      inspectionStatus === 'aprovado_com_apontamentos' || inspectionStatus === 'reprovado';

    await onSubmitEvaluation({
      brand_code: brandCode,
      model_code: modelCode,
      year_code: yearCode,
      asking_price_brl: askingPriceBrl,
      mileage_km: mileageKm,
      uf,
      condition,
      history: {
        single_owner: singleOwner,
        dealership_service: dealershipService,
        has_manual_spare_key: hasManualSpareKey,
      },
      inspection: {
        status: inspectionStatus,
        flags: showFlags ? inspectionFlags : [],
      },
    });
  }

  const showInspectionFlags =
    inspectionStatus === 'aprovado_com_apontamentos' || inspectionStatus === 'reprovado';

  return (
    <div className="panel-enter space-y-8">
      {/* Hero editorial claro */}
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-95 px-3 py-1 text-xs font-semibold text-primary-on-container">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Conta aberta e transparente na hora
        </span>

        <h1 className="mt-3 font-display text-[32px] font-semibold leading-[38px] tracking-tight text-on-background sm:text-[44px] sm:leading-[50px]">
          Descubra se o preço do veículo é justo em 30 segundos
        </h1>

        <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-surface-on-variant">
          Cruzamos a Tabela FIPE oficial com quilometragem, estado de conservação e laudo cautelar
          para você saber quanto vale pagar — sem cadastro e sem mistério.
        </p>
      </section>

      {/* Card principal do formulário */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mx-auto max-w-4xl rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-7"
      >
        {/* Abas: Buscar na FIPE | Colar Anúncio */}
        <div
          role="tablist"
          aria-label="Forma de informar o veículo"
          className="grid grid-cols-1 gap-2 rounded-md bg-surface-low p-1.5 sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'fipe'}
            onClick={() => setActiveTab('fipe')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded px-4 py-2.5 text-sm font-semibold ${
              activeTab === 'fipe'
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
            aria-selected={activeTab === 'paste'}
            onClick={() => setActiveTab('paste')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded px-4 py-2.5 text-sm font-semibold ${
              activeTab === 'paste'
                ? 'bg-surface-bright text-primary shadow-sm ring-1 ring-outline-variant'
                : 'text-surface-on-variant hover:text-on-background'
            }`}
          >
            <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Colar Anúncio</span>
          </button>
        </div>

        {/* Bloco da aba Colar Anúncio */}
        {activeTab === 'paste' && (
          <div className="mt-5 rounded-md border border-outline-variant bg-surface-low p-4 sm:p-5 panel-enter">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="ad-text-input" className="text-sm font-semibold text-on-background">
                Cole o texto do anúncio (OLX, Webmotors, WhatsApp...)
              </label>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-container px-2.5 py-1 text-xs font-semibold text-success-on-container">
                <Lock className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                Processado localmente no seu navegador
              </span>
            </div>

            <textarea
              id="ad-text-input"
              rows={4}
              value={rawAdText}
              onChange={(event) => setRawAdText(event.target.value)}
              placeholder="Ex.: VW Polo 1.0 TSI Comfortline 2020/2020, 68.000 km, único dono, revisões em dia, manual e chave reserva. São Paulo - SP. R$ 71.900"
              className="mt-2.5 w-full rounded border border-outline-variant bg-surface-bright p-3 text-sm text-on-background placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-surface-on-variant">
                Extraímos preço, ano, km, estado e palavras de alerta sem enviar esse texto para
                nenhum servidor.
              </p>
              <button
                type="button"
                onClick={handleParseAd}
                disabled={!rawAdText.trim()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-on hover:bg-primary-on-container disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Extrair dados do anúncio</span>
              </button>
            </div>

            {parsedAd && (
              <div className="mt-4 space-y-3 border-t border-outline-variant pt-4">
                {parsedAd.hasAnyExtractedData ? (
                  <>
                    <div className="flex items-center gap-2 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Dados extraídos e pré-preenchidos abaixo — confira a seleção da FIPE!
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      {parsedAd.brandHint && (
                        <span className="rounded-full bg-surface-bright px-2.5 py-1 border border-outline-variant">
                          Marca: <strong>{parsedAd.brandHint}</strong>
                        </span>
                      )}
                      {parsedAd.modelHint && (
                        <span className="rounded-full bg-surface-bright px-2.5 py-1 border border-outline-variant">
                          Modelo: <strong>{parsedAd.modelHint}</strong>
                        </span>
                      )}
                      {parsedAd.modelYear && (
                        <span className="font-numeric rounded-full bg-surface-bright px-2.5 py-1 border border-outline-variant">
                          Ano: <strong>{parsedAd.modelYear}</strong>
                        </span>
                      )}
                      {parsedAd.askingPriceBrl !== null && (
                        <span className="font-numeric rounded-full bg-surface-bright px-2.5 py-1 border border-outline-variant">
                          Pedido: <strong>{formatCurrency(parsedAd.askingPriceBrl)}</strong>
                        </span>
                      )}
                      {parsedAd.mileageKm !== null && (
                        <span className="font-numeric rounded-full bg-surface-bright px-2.5 py-1 border border-outline-variant">
                          KM: <strong>{formatMileage(parsedAd.mileageKm)}</strong>
                        </span>
                      )}
                      {parsedAd.uf && (
                        <span className="rounded-full bg-surface-bright px-2.5 py-1 border border-outline-variant">
                          UF: <strong>{parsedAd.uf}</strong>
                        </span>
                      )}
                    </div>

                    {parsedAd.alerts.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-warning">
                          Sinais de atenção encontrados no texto:
                        </p>
                        {parsedAd.alerts.map((alert) => (
                          <div
                            key={alert.code}
                            className={`flex items-start gap-2 rounded border p-3 text-xs ${
                              alert.severity === 'critical'
                                ? 'border-error/30 bg-error-container text-error-on-container'
                                : 'border-warning/30 bg-warning-container text-warning-on-container'
                            }`}
                          >
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <div>
                              <p className="font-semibold">
                                {alert.title} (&ldquo;{alert.keyword}&rdquo;)
                              </p>
                              <p className="mt-0.5 opacity-90">{alert.message}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-surface-on-variant">
                    Não identificamos preço, km ou modelo nesse texto. Você pode preencher os campos
                    manualmente logo abaixo.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* 1. Seleção do Veículo na Tabela FIPE */}
        <fieldset className="mt-6 space-y-4">
          <legend className="text-sm font-semibold uppercase tracking-wide text-surface-on-variant">
            1. Qual é o veículo? (Tabela FIPE)
          </legend>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <SearchableSelect
              id="fipe-brand"
              label="Marca"
              placeholder="Selecione a marca"
              searchPlaceholder="Filtrar marca (ex.: Fiat, VW)..."
              items={brands}
              value={brandCode}
              onChange={(nextCode) => setBrandCode(nextCode)}
              loading={loadingBrands}
              error={brandsError}
              onRetry={() => setBrandsReloadKey((k) => k + 1)}
            />

            <SearchableSelect
              id="fipe-model"
              label="Modelo e versão"
              placeholder={brandCode ? 'Selecione o modelo' : 'Escolha a marca primeiro'}
              searchPlaceholder="Filtrar modelo (ex.: Polo, Onix)..."
              items={models}
              value={modelCode}
              onChange={(nextCode) => setModelCode(nextCode)}
              disabled={!brandCode}
              loading={loadingModels}
              error={modelsError}
              onRetry={() => setModelsReloadKey((k) => k + 1)}
            />

            <SearchableSelect
              id="fipe-year"
              label="Ano / combustível"
              placeholder={modelCode ? 'Selecione o ano' : 'Escolha o modelo primeiro'}
              items={years}
              value={yearCode}
              onChange={(nextCode) => setYearCode(nextCode)}
              disabled={!modelCode}
              loading={loadingYears}
              error={yearsError}
              onRetry={() => setYearsReloadKey((k) => k + 1)}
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
                Preço pedido <span className="text-xs font-normal text-surface-on-variant">(opcional)</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-surface-on-variant">
                  R$
                </span>
                <input
                  id="asking-price"
                  type="text"
                  inputMode="decimal"
                  value={askingPriceInput}
                  onChange={(event) =>
                    setAskingPriceInput(event.target.value.replace(/[^\d.,]/g, ''))
                  }
                  placeholder="71.900,00"
                  className="font-numeric min-h-[44px] w-full rounded border border-outline-variant bg-surface-lowest py-2.5 pl-10 pr-3 text-sm text-on-background placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                value={mileageInput}
                onChange={(event) => setMileageInput(event.target.value.replace(/[^\d.]/g, ''))}
                placeholder="68000"
                className="font-numeric min-h-[44px] w-full rounded border border-outline-variant bg-surface-lowest px-3 py-2.5 text-sm text-on-background placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <span className="text-xs text-surface-on-variant">
                Comparada à média de 13.500 km/ano.
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="vehicle-uf" className="text-sm font-medium text-on-background">
                Estado (UF)
              </label>
              <select
                id="vehicle-uf"
                value={uf}
                onChange={(event) => setUf(event.target.value as UF)}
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
              const isSelected = condition === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setCondition(opt.value)}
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
            4. Histórico do carro
          </legend>

          <div className="flex flex-wrap gap-2.5">
            {(
              [
                {
                  id: 'single-owner',
                  label: 'Único dono',
                  checked: singleOwner,
                  onToggle: () => setSingleOwner((v) => !v),
                },
                {
                  id: 'dealership-service',
                  label: 'Revisões em dia / concessionária',
                  checked: dealershipService,
                  onToggle: () => setDealershipService((v) => !v),
                },
                {
                  id: 'manual-key',
                  label: 'Possui manual e chave reserva',
                  checked: hasManualSpareKey,
                  onToggle: () => setHasManualSpareKey((v) => !v),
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
              const isSelected = inspectionStatus === opt.value;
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
                  const isChecked = inspectionFlags.includes(flagOpt.value);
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
                          {flagOpt.label}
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
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded bg-primary px-6 py-3 text-base font-semibold text-primary-on hover:bg-primary-on-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Calculando faixa justa...</span>
              </>
            ) : (
              <>
                <Calculator className="h-5 w-5" aria-hidden="true" />
                <span>Avaliar veículo</span>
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
            Consultamos a referência atualizada do mês e mostramos a tendência recente de preço do
            modelo.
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
            Privacidade sem cadastro
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
            Sem pedir telefone ou CPF. Anúncios colados, checklist e comparador ficam só no seu
            navegador.
          </p>
        </div>
      </section>
    </div>
  );
}
