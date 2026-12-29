import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { ExportPdfModal } from './components/ExportPdfModal';
import { Header } from './components/Header';
import { HomeMenuOverlay, type HomeMenuDestination } from './components/HomeMenuOverlay';
import { HowItWorksModal } from './components/HowItWorksModal';
import { PageNavBar } from './components/PageNavBar';
import { WelcomeSplash } from './components/WelcomeSplash';
import { useAppSettings } from './hooks/useAppSettings';
import { useEvaluationFlow } from './hooks/useEvaluationFlow';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useSavedLibrary } from './hooks/useSavedLibrary';
import { ChecklistView } from './pages/ChecklistView';
import { ComparatorView } from './pages/ComparatorView';
import { EvaluationResultView } from './pages/EvaluationResultView';
import { VehicleInputView } from './pages/VehicleInputView';
import type { AppView } from './types/api';
import { buildPageNavConfig } from './utils/pageNavConfig';
import type { AppSettingKey, AppSettings } from './utils/settings';
import { MAX_COMPARISON_ITEMS, MAX_SAVED_BUDGETS } from './utils/storage';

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
  const [splashTrigger] = useState<{ id: number; durationMs: number }>(() => ({
    id: 1,
    durationMs: getInitialSplashDuration(),
  }));
  const [isHomeMenuOpen, setIsHomeMenuOpen] = useState<boolean>(
    () => import.meta.env.MODE !== 'test',
  );
  const [hasEnteredApp, setHasEnteredApp] = useState(false);
  const [currentView, setCurrentView] = useState<AppView>('input');
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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

  const navigateTo = useCallback((view: AppView) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const {
    settings: appSettings,
    modifiedCount: modifiedSettingsCount,
    updateSetting: updateAppSetting,
    resetSetting: resetAppSetting,
    resetAllSettings: resetAllAppSettings,
  } = useAppSettings();

  const library = useSavedLibrary({ triggerToast });

  const flow = useEvaluationFlow({
    currentView,
    defaultUf: appSettings.defaultUf,
    navigateTo,
    triggerToast,
    onDossierLoaded: library.syncDossierToLibrary,
  });

  const { syncDefaultUfToUntouchedDraft } = flow;

  const handleUpdateSetting = useCallback(
    <K extends AppSettingKey>(key: K, value: AppSettings[K]) => {
      updateAppSetting(key, value);
      if (key === 'defaultUf') {
        const nextUf = value as AppSettings['defaultUf'];
        if (nextUf) syncDefaultUfToUntouchedDraft(nextUf);
      }
    },
    [syncDefaultUfToUntouchedDraft, updateAppSetting],
  );

  const handleResetSetting = useCallback(
    <K extends AppSettingKey>(key: K) => {
      resetAppSetting(key);
      if (key === 'defaultUf') {
        syncDefaultUfToUntouchedDraft('SP');
      }
    },
    [resetAppSetting, syncDefaultUfToUntouchedDraft],
  );

  const handleResetAllSettings = useCallback(() => {
    resetAllAppSettings();
    syncDefaultUfToUntouchedDraft('SP');
    triggerToast('Configurações restauradas para o padrão.');
  }, [resetAllAppSettings, syncDefaultUfToUntouchedDraft, triggerToast]);

  const handleNavigateHome = useCallback(() => setIsHomeMenuOpen(true), []);
  const handleCloseHomeMenu = useCallback(() => setIsHomeMenuOpen(false), []);
  const handleSelectMenuDestination = useCallback(
    (destination: HomeMenuDestination) => {
      setHasEnteredApp(true);
      navigateTo(destination);
    },
    [navigateTo],
  );

  const navConfig = buildPageNavConfig({
    currentView,
    hasCurrentEvaluation: Boolean(flow.currentEvaluation),
    comparisonsCount: library.comparisons.length,
    onOpenMenu: handleNavigateHome,
    onNavigate: navigateTo,
  });

  const activeEvaluation = flow.currentEvaluation;
  const activeSnapshot = flow.currentInputSnapshot;
  const activeInComparator = activeEvaluation
    ? library.checkInComparator(activeEvaluation.evaluation_id)
    : false;
  const activeSavedBudget = activeEvaluation
    ? library.findSavedBudget(activeEvaluation.evaluation_id)
    : undefined;
  const activeIsSavedBudget = activeEvaluation
    ? library.checkInSavedBudgets(activeEvaluation.evaluation_id)
    : false;

  return (
    <>
      <WelcomeSplash key={splashTrigger.id} durationMs={splashTrigger.durationMs} />
      <HomeMenuOverlay
        isOpen={isHomeMenuOpen}
        savedBudgetsCount={library.savedBudgets.length}
        comparisonCount={library.comparisons.length}
        swipeDestination={flow.hasSessionEvaluation && activeEvaluation ? 'result' : 'input'}
        canDismiss={hasEnteredApp}
        onSelectDestination={handleSelectMenuDestination}
        onCloseComplete={handleCloseHomeMenu}
      />

      <div className="flex min-h-screen flex-col bg-background text-on-background no-print">
        <div data-sticky-chrome="true" className="sticky top-0 z-30 no-print">
          <Header
            currentView={currentView}
            comparisonCount={library.comparisons.length}
            savedBudgetsCount={library.savedBudgets.length}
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
              draft={flow.formDraft}
              onDraftChange={flow.handleDraftChange}
              onResetDraft={flow.handleResetFormDraft}
              isSubmitting={flow.isEvaluating}
              submitError={flow.evaluationError}
              onSubmitEvaluation={flow.handleSubmitEvaluation}
            />
          )}

          {currentView === 'result' && activeEvaluation && activeSnapshot && (
            <EvaluationResultView
              evaluation={activeEvaluation}
              inputSnapshot={activeSnapshot}
              isInComparator={activeInComparator}
              comparatorLimitReached={library.comparisons.length >= MAX_COMPARISON_ITEMS}
              onAddToComparator={() =>
                library.addToComparator(activeEvaluation, activeSnapshot, flow.dossierData)
              }
              onOpenComparator={() => navigateTo('comparator')}
              isSavedBudget={activeIsSavedBudget}
              savedBudgetNickname={activeSavedBudget?.nickname ?? ''}
              budgetsLimitReached={library.savedBudgets.length >= MAX_SAVED_BUDGETS}
              onSaveBudget={(nickname) =>
                library.saveCurrentBudget(
                  activeEvaluation,
                  activeSnapshot,
                  flow.dossierData,
                  nickname,
                )
              }
              onOpenBudgets={() => navigateTo('budgets')}
              onExportPdf={() =>
                library.exportCurrentPdf(activeEvaluation, activeSnapshot, flow.dossierData)
              }
              dossierStatus={flow.dossierStatus}
              dossierData={flow.dossierData}
              dossierError={flow.dossierError}
              onRetryDossier={flow.retryDossier}
              checklistCheckedCount={flow.checklistCheckedCount}
              checklistTotalCount={flow.checklistTotalCount}
              onOpenChecklist={() => navigateTo('checklist')}
              isRecalculatingInspection={flow.isRecalculatingInspection}
              onUpdateInspection={flow.handleUpdateEvaluationInspection}
            />
          )}

          {currentView === 'checklist' && activeEvaluation && (
            <ChecklistView
              evaluation={activeEvaluation}
              chronicIssues={flow.chronicIssues}
              onProgressChange={flow.refreshChecklistProgress}
            />
          )}

          {currentView === 'comparator' && (
            <ComparatorView
              items={library.comparisons}
              currentEvaluation={activeEvaluation}
              currentEvaluationInComparator={activeInComparator}
              onAddCurrentEvaluation={() => {
                if (activeEvaluation && activeSnapshot) {
                  library.addToComparator(activeEvaluation, activeSnapshot, flow.dossierData);
                }
              }}
              onOpenEvaluation={(item) =>
                flow.openStoredVehicle(item.evaluation, item.inputSnapshot, item.dossier)
              }
              onRemoveItem={library.removeFromComparator}
              onNewEvaluation={() => navigateTo('input')}
              onOpenExportModal={() => library.setIsExportModalOpen(true)}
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
                budgets={library.savedBudgets}
                comparedIds={library.comparedIdsSet}
                comparatorLimitReached={library.comparisons.length >= MAX_COMPARISON_ITEMS}
                onOpenBudget={(budget) =>
                  flow.openStoredVehicle(budget.evaluation, budget.inputSnapshot, budget.dossier)
                }
                onAddToComparator={library.addBudgetToComparator}
                onExportBudgetPdf={library.exportBudgetPdf}
                onUpdateNickname={library.updateNickname}
                onDeleteBudget={library.deleteBudget}
                onImportBudgets={library.importBudgets}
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
                onStartFipe={() => flow.openInputWithMode('fipe')}
                onStartPaste={() => flow.openInputWithMode('paste')}
                onStartNegotiate={() => flow.openInputWithMode('fipe')}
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

        <HowItWorksModal isOpen={isHowItWorksOpen} onClose={() => setIsHowItWorksOpen(false)} />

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
          isOpen={library.isExportModalOpen}
          items={library.comparisons}
          nicknamesById={library.nicknamesById}
          onClose={() => library.setIsExportModalOpen(false)}
          onExportUnified={library.exportUnifiedPdf}
          onExportSingle={library.exportSingleFromComparator}
        />
      </div>

      {/* Documento editorial exclusivo para @media print / Salvar como PDF (lazy-loaded) */}
      {library.printJob !== null && (
        <Suspense fallback={null}>
          <PrintableReport job={library.printJob} />
        </Suspense>
      )}
    </>
  );
}

export default App;
