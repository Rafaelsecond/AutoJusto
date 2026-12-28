import { useState } from 'react';
import {
  Bike,
  Bookmark,
  BookmarkCheck,
  Car,
  Check,
  FileDown,
  Gauge,
  MapPin,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { AiDossierSection } from '../components/AiDossierSection';
import { DecisionSupportTabs } from '../components/DecisionSupportTabs';
import { FairPriceRangeCard } from '../components/FairPriceRangeCard';
import { OpportunityThermometer } from '../components/OpportunityThermometer';
import { PriceWaterfall } from '../components/PriceWaterfall';
import { ProvenanceCheckSection } from '../components/ProvenanceCheckSection';
import { RiskAlertsBanner } from '../components/RiskAlertsBanner';
import type {
  DossierResponse,
  EvaluationResponse,
  InspectionFlag,
  InspectionStatus,
  SavedComparisonItem,
} from '../types/api';
import { formatCurrency, formatMileage } from '../utils/format';
import { MAX_NICKNAME_LENGTH } from '../utils/storage';

interface EvaluationResultViewProps {
  evaluation: EvaluationResponse;
  inputSnapshot: SavedComparisonItem['inputSnapshot'];
  isInComparator: boolean;
  comparatorLimitReached: boolean;
  onAddToComparator: () => void;
  onOpenComparator: () => void;
  isSavedBudget: boolean;
  savedBudgetNickname: string;
  budgetsLimitReached: boolean;
  onSaveBudget: (nickname: string) => void;
  onOpenBudgets: () => void;
  onExportPdf: () => void;
  dossierStatus: 'idle' | 'loading' | 'loaded' | 'error';
  dossierData: DossierResponse | null;
  dossierError: string | null;
  onRetryDossier: () => void;
  checklistCheckedCount: number;
  checklistTotalCount: number;
  onOpenChecklist: () => void;
  isRecalculatingInspection?: boolean;
  onUpdateInspection?: (
    status: InspectionStatus,
    flags: InspectionFlag[],
  ) => Promise<void> | void;
}

export function EvaluationResultView({
  evaluation,
  inputSnapshot,
  isInComparator,
  comparatorLimitReached,
  onAddToComparator,
  onOpenComparator,
  isSavedBudget,
  savedBudgetNickname,
  budgetsLimitReached,
  onSaveBudget,
  onOpenBudgets,
  onExportPdf,
  dossierStatus,
  dossierData,
  dossierError,
  onRetryDossier,
  checklistCheckedCount,
  checklistTotalCount,
  onOpenChecklist,
  isRecalculatingInspection = false,
  onUpdateInspection,
}: EvaluationResultViewProps) {
  const [showNicknameBox, setShowNicknameBox] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState(savedBudgetNickname);

  const { vehicle, fipe, opportunity } = evaluation;
  const isMotorcycle = (vehicle.vehicle_type ?? inputSnapshot.vehicle_type ?? 'cars') === 'motorcycles';

  function handleSaveButtonClick() {
    setNicknameDraft(savedBudgetNickname);
    setShowNicknameBox((prev) => !prev);
  }

  function handleConfirmSaveBudget() {
    onSaveBudget(nicknameDraft);
    setShowNicknameBox(false);
  }

  return (
    <div className="panel-enter space-y-6">
      {/* Cabeçalho do Laudo */}
      <section className="rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-surface-on-variant">
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-95 px-2.5 py-0.5 text-xs font-semibold text-primary-on-container">
                {isMotorcycle ? (
                  <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Car className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isMotorcycle ? 'Moto' : 'Carro'}</span>
              </span>
              <span className="font-numeric rounded bg-surface-container px-2 py-0.5 font-semibold text-on-background">
                FIPE {vehicle.fipe_code}
              </span>
              <span>{vehicle.fuel}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-numeric">{formatMileage(inputSnapshot.mileage_km)}</span>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {inputSnapshot.uf}
              </span>
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-on-background sm:text-4xl">
              {vehicle.brand} {vehicle.model}{' '}
              <span className="font-numeric text-primary">{vehicle.model_year}</span>
            </h1>

            <p className="mt-1.5 text-sm text-surface-on-variant">
              Referência FIPE de {vehicle.reference_month}:{' '}
              <strong className="font-numeric text-on-background">
                {formatCurrency(fipe.price_brl)}
              </strong>
              {opportunity && (
                <>
                  {' '}
                  · Preço pedido:{' '}
                  <strong className="font-numeric text-on-background">
                    {formatCurrency(opportunity.asking_price_brl)}
                  </strong>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSavedBudget ? (
              <button
                type="button"
                onClick={handleSaveButtonClick}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-success/40 bg-success-container px-3.5 py-2 text-xs font-semibold text-success-on-container hover:bg-success-container/80 sm:text-sm"
              >
                <BookmarkCheck className="h-4 w-4 text-success" aria-hidden="true" />
                <span>Salvo em Orçamentos ✓</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveButtonClick}
                disabled={budgetsLimitReached}
                title={
                  budgetsLimitReached
                    ? 'Limite de 20 orçamentos atingido. Exclua um em Meus Orçamentos para salvar outro.'
                    : 'Guardar este laudo em Meus Orçamentos'
                }
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                  budgetsLimitReached
                    ? 'cursor-not-allowed border border-outline-variant bg-surface-low text-outline'
                    : 'btn-glass-soft'
                }`}
              >
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                <span>{budgetsLimitReached ? 'Orçamentos cheios (20)' : 'Salvar orçamento'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-outline-variant bg-surface-low px-3.5 py-2 text-xs font-semibold text-on-background hover:border-primary hover:bg-primary-95/40 hover:text-primary sm:text-sm"
            >
              <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Exportar relatório</span>
            </button>

            {isInComparator ? (
              <button
                type="button"
                onClick={onOpenComparator}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-success/40 bg-success-container px-3.5 py-2 text-xs font-semibold text-success-on-container hover:bg-success-container/80 sm:text-sm"
              >
                <Check className="h-4 w-4 text-success" aria-hidden="true" />
                <span>No comparador ✓</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddToComparator}
                disabled={comparatorLimitReached}
                title={
                  comparatorLimitReached
                    ? 'O comparador aceita até 4 veículos. Remova um item para adicionar outro.'
                    : 'Salvar este veículo para comparar lado a lado'
                }
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                  comparatorLimitReached
                    ? 'cursor-not-allowed border border-outline-variant bg-surface-low text-outline'
                    : 'btn-glass-primary'
                }`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {comparatorLimitReached
                    ? 'Comparador cheio (4/4)'
                    : 'Adicionar ao Comparador'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Popover inline para apelido opcional ao salvar/atualizar orçamento */}
        {showNicknameBox && (
          <div className="mt-4 rounded-md border border-primary/30 bg-surface-low p-3.5 panel-enter">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="budget-nickname-input"
                  className="block text-xs font-semibold text-on-background"
                >
                  Apelido para lembrar depois{' '}
                  <span className="font-normal text-surface-on-variant">(opcional)</span>
                </label>
                <input
                  id="budget-nickname-input"
                  type="text"
                  maxLength={MAX_NICKNAME_LENGTH}
                  value={nicknameDraft}
                  onChange={(e) => setNicknameDraft(e.target.value)}
                  placeholder={
                    isMotorcycle
                      ? 'Ex.: Fazer azul loja do centro'
                      : 'Ex.: Polo prata particular zona sul'
                  }
                  className="mt-1 min-h-[40px] w-full rounded border border-outline-variant bg-surface-bright px-3 py-1.5 text-sm text-on-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:self-end">
                <button
                  type="button"
                  onClick={handleConfirmSaveBudget}
                  className="min-h-[40px] rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-on hover:bg-primary-on-container"
                >
                  {isSavedBudget ? 'Atualizar apelido' : 'Confirmar e salvar'}
                </button>
                {isSavedBudget && (
                  <button
                    type="button"
                    onClick={onOpenBudgets}
                    className="min-h-[40px] rounded border border-outline-variant bg-surface-bright px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-95/40"
                  >
                    Ver Meus Orçamentos
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNicknameBox(false)}
                  className="min-h-[40px] rounded border border-outline-variant bg-surface-bright px-3 py-2 text-xs font-semibold text-surface-on-variant"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Alertas de Risco */}
      <RiskAlertsBanner alerts={evaluation.risk_alerts} />

      {/* Termômetro de Oportunidade */}
      <OpportunityThermometer opportunity={opportunity} fairPrice={evaluation.fair_price} />

      {/* Faixa Justa + Decomposição (Waterfall) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <FairPriceRangeCard evaluation={evaluation} />
        </div>
        <div className="lg:col-span-6">
          <PriceWaterfall items={evaluation.waterfall} fairPrice={evaluation.fair_price} />
        </div>
      </div>

      {/* Velocidade 2: Dossiê Inteligente por IA */}
      <AiDossierSection
        status={dossierStatus}
        data={dossierData}
        errorMessage={dossierError}
        onRetry={onRetryDossier}
        fipePriceBrl={fipe.price_brl}
        vehicleType={isMotorcycle ? 'motorcycles' : 'cars'}
      />

      {/* Apoio à Decisão: Custos, Checklist e Links Reais */}
      <DecisionSupportTabs
        evaluation={evaluation}
        checklistCheckedCount={checklistCheckedCount}
        checklistTotalCount={checklistTotalCount}
        onOpenChecklist={onOpenChecklist}
      />

      {/* Nível 2 (Opcional): Procedência DETRAN/SENATRAN + Interpretador Local de Laudo Cautelar */}
      {onUpdateInspection && (
        <ProvenanceCheckSection
          key={evaluation.evaluation_id}
          uf={inputSnapshot.uf}
          vehicleType={isMotorcycle ? 'motorcycles' : 'cars'}
          currentStatus={inputSnapshot.inspection_status}
          currentFlags={inputSnapshot.inspection_flags}
          isRecalculating={isRecalculatingInspection}
          onApplyInspection={onUpdateInspection}
        />
      )}

      {/* Aviso ético fixo */}
      <footer className="rounded-md border border-outline-variant bg-surface-low p-4 text-xs leading-relaxed text-surface-on-variant">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            <strong>Aviso de transparência:</strong> as estimativas do AutoJusto apoiam sua pesquisa
            e negociação, mas não substituem vistoria mecânica profissional, consulta oficial no
            DETRAN nem laudo cautelar certificado.
          </p>
        </div>
      </footer>
    </div>
  );
}
