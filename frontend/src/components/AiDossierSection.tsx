import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  ExternalLink,
  Fuel,
  Gauge,
  Handshake,
  Image,
  Info,
  Package,
  PlayCircle,
  RefreshCw,
  Settings2,
  Shield,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Wrench,
} from 'lucide-react';
import { InfoPopover } from './InfoPopover';
import { sortChronicIssues } from '../data/checklistItems';
import type {
  ChronicSeverity,
  DossierResponse,
  InsuranceRiskLevel,
  VehicleType,
} from '../types/api';
import { formatCurrency } from '../utils/format';
import { estimateAnnualInsuranceRange } from '../utils/insuranceEstimate';
import { isSafeVisualReferenceUrl } from '../utils/marketLinks';

interface AiDossierSectionProps {
  status: 'idle' | 'loading' | 'loaded' | 'error';
  data: DossierResponse | null;
  errorMessage?: string | null;
  onRetry: () => void;
  fipePriceBrl?: number;
  vehicleType?: VehicleType;
}

type DossierTab = 'summary' | 'pros_cons' | 'chronic' | 'negotiation';

const INSURANCE_BADGE: Record<InsuranceRiskLevel, string> = {
  baixo: 'border-success/30 bg-success-container text-success-on-container',
  medio: 'border-warning/30 bg-warning-container text-warning-on-container',
  alto: 'border-error/30 bg-error-container text-error-on-container',
};

const SEVERITY_BADGE: Record<ChronicSeverity, { label: string; classes: string }> = {
  alta: {
    label: 'Severidade alta',
    classes: 'border-error/30 bg-error-container text-error-on-container',
  },
  media: {
    label: 'Severidade média',
    classes: 'border-warning/30 bg-warning-container text-warning-on-container',
  },
  baixa: {
    label: 'Severidade baixa',
    classes: 'border-primary/25 bg-primary-95 text-primary-on-container',
  },
};

export function AiDossierSection({
  status,
  data,
  errorMessage,
  onRetry,
  fipePriceBrl,
  vehicleType = 'cars',
}: AiDossierSectionProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('summary');
  const sectionRef = useRef<HTMLElement | null>(null);

  function handleOpenChronicIssues() {
    setActiveTab('chronic');

    window.requestAnimationFrame(() => {
      const sectionEl = sectionRef.current;
      if (!sectionEl || typeof window.scrollTo !== 'function') return;

      const stickyChrome = document.querySelector<HTMLElement>('[data-sticky-chrome="true"]');
      const stickyHeight = stickyChrome ? stickyChrome.getBoundingClientRect().height : 120;
      const gapPx = 12;
      const targetTop = Math.max(
        0,
        window.scrollY + sectionEl.getBoundingClientRect().top - stickyHeight - gapPx,
      );

      const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      window.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });
  }

  const sortedChronicIssues = data?.dossier ? sortChronicIssues(data.dossier.chronic_issues) : [];
  const quickSpecs = data?.dossier?.quick_specs ?? null;
  const insuranceProfile = data?.dossier?.insurance_profile ?? null;
  const insuranceEstimate =
    insuranceProfile && fipePriceBrl && fipePriceBrl > 0
      ? estimateAnnualInsuranceRange(fipePriceBrl, vehicleType, insuranceProfile.risk_level)
      : null;
  const CapacityIcon =
    vehicleType === 'motorcycles' ||
    (quickSpecs?.capacity_label.toLowerCase().includes('tanque') ?? false)
      ? Droplets
      : Package;
  const highSeverityIssues = sortedChronicIssues.filter((issue) => issue.severity === 'alta');
  const mediumSeverityIssues = sortedChronicIssues.filter((issue) => issue.severity === 'media');
  const highlightedIssues =
    highSeverityIssues.length > 0 ? highSeverityIssues : mediumSeverityIssues;
  const hasHighSeverity = highSeverityIssues.length > 0;

  return (
    <section
      ref={sectionRef}
      aria-label="Dossiê Inteligente do Modelo"
      className="rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-container/60 px-2.5 py-0.5 text-xs font-semibold text-tertiary-on-container">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Dossiê Inteligente (IA)
            </span>
            {data?.status === 'ready' && data.cached && (
              <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-medium text-surface-on-variant">
                Em cache rápido
              </span>
            )}
          </div>
          <h2 className="mt-1.5 font-display text-2xl font-semibold text-on-background">
            O que você precisa saber sobre este modelo
          </h2>
        </div>
      </div>

      {/* Estado Loading (Velocidade 2 assíncrona) */}
      {(status === 'loading' || status === 'idle') && (
        <div className="mt-5 space-y-3" aria-busy="true" aria-live="polite">
          <p className="text-sm text-surface-on-variant">
            Montando o dossiê qualitativo do modelo enquanto você já confere os números da FIPE...
          </p>
          <div className="space-y-2.5 animate-pulse">
            <div className="h-4 w-3/4 rounded bg-surface-container" />
            <div className="h-4 w-full rounded bg-surface-container" />
            <div className="h-4 w-5/6 rounded bg-surface-container" />
          </div>
          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 animate-pulse">
            <div className="h-24 rounded-md bg-surface-low" />
            <div className="h-24 rounded-md bg-surface-low" />
          </div>
        </div>
      )}

      {/* Modo degradado gracioso (unavailable ou erro de rede) */}
      {(status === 'error' || (status === 'loaded' && data?.status === 'unavailable')) && (
        <div
          data-testid="dossier-unavailable"
          className="mt-5 rounded-md border border-outline-variant bg-surface-low p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-on-background">
                Dossiê por IA indisponível no momento
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
                {data?.disclaimer ||
                  errorMessage ||
                  'A camada de IA não pôde responder agora, mas a sua avaliação FIPE, a faixa justa, os custos iniciais e o checklist seguem 100% prontos para usar.'}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded border border-outline-variant bg-surface-bright px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Tentar carregar dossiê novamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Estado Ready */}
      {status === 'loaded' && data?.status === 'ready' && data.dossier && (
        <div className="mt-5 panel-enter">
          <div
            role="tablist"
            aria-label="Seções do Dossiê Inteligente"
            className="flex flex-wrap gap-2 border-b border-outline-variant pb-3"
          >
            {(
              [
                { id: 'summary', label: 'Resumo & Mercado' },
                { id: 'pros_cons', label: 'Prós & Contras' },
                {
                  id: 'chronic',
                  label: `Pontos Crônicos (${data.dossier.chronic_issues.length})`,
                },
                { id: 'negotiation', label: 'Dicas de Negociação' },
              ] as Array<{ id: DossierTab; label: string }>
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-semibold sm:text-sm ${
                    isSelected
                      ? 'bg-primary text-primary-on'
                      : 'bg-surface-low text-surface-on-variant hover:bg-surface-container hover:text-on-background'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div key={activeTab} className="mt-4 panel-enter">
            {activeTab === 'summary' && (
              <div className="space-y-4 text-sm leading-relaxed text-surface-on-variant">
                <div className="rounded-md bg-surface-low p-4">
                  <h3 className="text-sm font-semibold text-on-background">Visão geral</h3>
                  <p className="mt-1.5">{data.dossier.executive_summary}</p>
                </div>
                <div className="rounded-md bg-surface-low p-4">
                  <h3 className="text-sm font-semibold text-on-background">
                    Histórico e liquidez no mercado
                  </h3>
                  <p className="mt-1.5">{data.dossier.market_history}</p>
                </div>

                {quickSpecs && (
                  <div
                    data-testid="dossier-quick-specs"
                    className="rounded-md border border-outline-variant bg-surface-low p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-on-background">
                        Ficha rápida e consumo (referência)
                      </h3>
                      <InfoPopover
                        label="Sobre a ficha rápida e consumo"
                        align="right"
                      >
                        <p>
                          Valores médios de referência para este modelo. Podem variar conforme a
                          versão exata, o estilo de condução, o combustível e o estado de manutenção.
                        </p>
                      </InfoPopover>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded border border-outline-variant/80 bg-surface-bright p-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-surface-on-variant">
                          <Gauge className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>Motor</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-on-background">
                          {quickSpecs.engine}
                        </p>
                      </div>

                      <div className="rounded border border-outline-variant/80 bg-surface-bright p-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-surface-on-variant">
                          <Settings2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>Câmbio</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-on-background">
                          {quickSpecs.transmission}
                        </p>
                      </div>

                      <div className="rounded border border-outline-variant/80 bg-surface-bright p-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-surface-on-variant">
                          <Fuel className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>Consumo médio</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-on-background">
                          {quickSpecs.fuel_consumption}
                        </p>
                      </div>

                      <div className="rounded border border-outline-variant/80 bg-surface-bright p-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-surface-on-variant">
                          <CapacityIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>{quickSpecs.capacity_label}</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-on-background">
                          {quickSpecs.capacity_value}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {insuranceProfile && insuranceEstimate && (
                  <div
                    data-testid="dossier-insurance-estimate"
                    className="rounded-md border border-outline-variant bg-surface-low p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Shield className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <h3 className="text-sm font-semibold text-on-background">
                          Estimativa de seguro (referência)
                        </h3>
                      </div>

                      <InfoPopover label="Sobre a estimativa de seguro" align="right">
                        <p>
                          O preço real do seguro muda bastante (pode variar até 3x) conforme a idade
                          do condutor, o CEP onde o veículo pernoita, ter garagem e a classe de
                          bônus.
                        </p>
                        <p>
                          Por isso mostramos essa faixa apenas como referência, separada dos custos
                          iniciais obrigatórios (IPVA e transferência).
                        </p>
                      </InfoPopover>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${INSURANCE_BADGE[insuranceEstimate.riskLevel]}`}
                      >
                        {insuranceEstimate.riskLabel}
                      </span>
                      <p className="font-numeric text-base font-semibold text-on-background sm:text-lg">
                        {formatCurrency(insuranceEstimate.minAnnualBrl)} a{' '}
                        {formatCurrency(insuranceEstimate.maxAnnualBrl)} / ano
                      </p>
                      <span className="font-numeric text-xs text-surface-on-variant">
                        (~{formatCurrency(insuranceEstimate.minMonthlyBrl)} a{' '}
                        {formatCurrency(insuranceEstimate.maxMonthlyBrl)} / mês)
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-surface-on-variant sm:text-sm">
                      {insuranceProfile.summary}
                    </p>
                  </div>
                )}

                {highlightedIssues.length > 0 && (
                  <div
                    data-testid="summary-chronic-alert"
                    className={`rounded-md border p-4 ${
                      hasHighSeverity
                        ? 'border-error/30 bg-error-container/70 text-error-on-container'
                        : 'border-warning/30 bg-warning-container/70 text-warning-on-container'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            hasHighSeverity ? 'text-error' : 'text-warning'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">
                            {hasHighSeverity
                              ? `Atenção antes de fechar: ${highSeverityIssues.length} ${
                                  highSeverityIssues.length === 1
                                    ? 'ponto crônico de severidade alta'
                                    : 'pontos crônicos de severidade alta'
                                }`
                              : `Vale conferir na visita: ${mediumSeverityIssues.length} ${
                                  mediumSeverityIssues.length === 1
                                    ? 'ponto crônico de severidade média'
                                    : 'pontos crônicos de severidade média'
                                }`}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed opacity-90 sm:text-sm">
                            {highlightedIssues.map((issue) => issue.component).join(' · ')}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenChronicIssues}
                        className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-current/20 bg-surface-bright px-3.5 py-1.5 text-xs font-semibold text-on-background hover:border-primary hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:self-center"
                      >
                        <span>Ver detalhes em Pontos Crônicos</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'pros_cons' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-md border border-success/25 bg-success-container/50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-success-on-container">
                    <ThumbsUp className="h-4 w-4 text-success" aria-hidden="true" />
                    <span>Pontos fortes</span>
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-on-background">
                    {data.dossier.pros.map((pro) => (
                      <li key={pro} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <span>{pro}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-md border border-warning/25 bg-warning-container/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-warning-on-container">
                    <ThumbsDown className="h-4 w-4 text-warning" aria-hidden="true" />
                    <span>Pontos de atenção</span>
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-on-background">
                    {data.dossier.cons.map((con) => (
                      <li key={con} className="flex items-start gap-2">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                          aria-hidden="true"
                        />
                        <span>{con}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'chronic' && (
              <div className="space-y-3">
                {data.dossier.chronic_issues.length === 0 ? (
                  <p className="text-sm text-surface-on-variant">
                    Nenhum ponto crônico recorrente destacado para esta versão. Ainda assim, siga o
                    checklist presencial completo.
                  </p>
                ) : (
                  sortedChronicIssues.map((issue) => {
                    const sev = SEVERITY_BADGE[issue.severity] ?? SEVERITY_BADGE.media;
                    const hasVideo = isSafeVisualReferenceUrl(issue.video_search_url);
                    const hasImage = isSafeVisualReferenceUrl(issue.image_search_url);

                    return (
                      <div
                        key={`${issue.component}-${issue.severity}`}
                        className="rounded-md border border-outline-variant bg-surface-low p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Wrench className="h-4 w-4 text-primary" aria-hidden="true" />
                            <h3 className="text-sm font-semibold text-on-background">
                              {issue.component}
                            </h3>
                          </div>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${sev.classes}`}
                          >
                            {sev.label}
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-surface-on-variant">
                          <strong>Como conferir na visita:</strong> {issue.what_to_check}
                        </p>

                        {(hasVideo || hasImage) && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {hasVideo && (
                              <a
                                href={issue.video_search_url!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-outline-variant bg-surface-bright px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary hover:bg-primary-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>Ver vídeos no YouTube</span>
                                <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                              </a>
                            )}
                            {hasImage && (
                              <a
                                href={issue.image_search_url!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-outline-variant bg-surface-bright px-3 py-1.5 text-xs font-semibold text-on-background hover:border-primary hover:bg-primary-95 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <Image className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>Ver fotos de referência</span>
                                <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'negotiation' && (
              <ul className="space-y-2.5">
                {data.dossier.negotiation_tips.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2.5 rounded-md border border-outline-variant bg-surface-low p-3.5 text-sm leading-relaxed text-on-background"
                  >
                    <Handshake
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="mt-4 border-t border-outline-variant/70 pt-3 text-xs leading-relaxed text-surface-on-variant">
            {data.disclaimer}
          </p>
        </div>
      )}
    </section>
  );
}
