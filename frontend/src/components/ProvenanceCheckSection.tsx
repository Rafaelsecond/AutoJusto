import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileSearch,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AlertSeverity,
  InspectionFlag,
  InspectionStatus,
  UF,
  VehicleType,
} from '../types/api';
import {
  MAX_CAUTELAR_TEXT_LENGTH,
  parseCautelarText,
  type CautelarParseResult,
} from '../utils/cautelarParser';
import { INSPECTION_FLAG_OPTIONS, INSPECTION_STATUS_OPTIONS } from '../utils/format';
import { getOfficialCheckLinks } from '../utils/officialPortals';

interface ProvenanceCheckSectionProps {
  uf: UF;
  vehicleType: VehicleType;
  currentStatus: InspectionStatus;
  currentFlags: InspectionFlag[];
  isRecalculating: boolean;
  onApplyInspection: (status: InspectionStatus, flags: InspectionFlag[]) => Promise<void> | void;
}

const FINDING_STYLES: Record<
  AlertSeverity,
  { container: string; iconColor: string; badge: string; label: string; Icon: typeof AlertOctagon }
> = {
  critical: {
    container: 'border-error/35 bg-error-container text-error-on-container',
    iconColor: 'text-error',
    badge: 'bg-error text-error-on',
    label: 'Risco crítico',
    Icon: AlertOctagon,
  },
  warning: {
    container: 'border-warning/35 bg-warning-container text-warning-on-container',
    iconColor: 'text-warning',
    badge: 'bg-warning text-warning-on',
    label: 'Atenção',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-primary/30 bg-primary-95/70 text-primary-on-container',
    iconColor: 'text-primary',
    badge: 'bg-primary text-primary-on',
    label: 'Observação',
    Icon: Info,
  },
};

function getStatusBadgeLabel(status: InspectionStatus): string | null {
  switch (status) {
    case 'aprovado':
      return 'Laudo aprovado';
    case 'aprovado_com_apontamentos':
      return 'Com apontamentos';
    case 'reprovado':
      return 'Laudo reprovado';
    default:
      return null;
  }
}

export function ProvenanceCheckSection({
  uf,
  vehicleType,
  currentStatus,
  currentFlags,
  isRecalculating,
  onApplyInspection,
}: ProvenanceCheckSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [rawText, setRawText] = useState('');
  const [parseResult, setParseResult] = useState<CautelarParseResult | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<InspectionStatus>(currentStatus);
  const [selectedFlags, setSelectedFlags] = useState<InspectionFlag[]>(currentFlags);

  // Sincroniza controles locais quando o usuário abre outra avaliação
  useEffect(() => {
    setSelectedStatus(currentStatus);
    setSelectedFlags(currentFlags);
  }, [currentStatus, currentFlags]);

  const officialLinks = getOfficialCheckLinks(uf);
  const isMotorcycle = vehicleType === 'motorcycles';
  const currentStatusBadge = getStatusBadgeLabel(currentStatus);
  const showFlagsPicker =
    selectedStatus === 'aprovado_com_apontamentos' || selectedStatus === 'reprovado';

  function handleInterpretText() {
    const result = parseCautelarText(rawText);
    setParseResult(result);
    if (result.hasAnyDetection) {
      setSelectedStatus(result.suggestedStatus);
      setSelectedFlags(
        result.suggestedStatus === 'aprovado_com_apontamentos' ||
          result.suggestedStatus === 'reprovado'
          ? result.flags
          : [],
      );
    }
  }

  function handleStatusChange(nextStatus: InspectionStatus) {
    setSelectedStatus(nextStatus);
    if (nextStatus === 'nao_feito' || nextStatus === 'aprovado') {
      setSelectedFlags([]);
    }
  }

  function handleToggleFlag(flag: InspectionFlag) {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag],
    );
  }

  async function handleApplyClick() {
    const flagsToSend = showFlagsPicker ? selectedFlags : [];
    await onApplyInspection(selectedStatus, flagsToSend);
  }

  return (
    <section
      aria-label="Procedência e interpretador de laudo cautelar"
      className="rounded-lg border border-outline-variant bg-surface-bright"
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((prev) => !prev)}
        className="flex w-full items-start justify-between gap-3 p-5 text-left hover:bg-surface-low/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-surface-on-variant">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Opcional · Para quem vai negociar
            </span>
            {currentStatusBadge && (
              <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary-95 px-2.5 py-0.5 text-xs font-semibold text-primary-on-container">
                {currentStatusBadge}
                {currentFlags.length > 0 ? ` (${currentFlags.length})` : ''}
              </span>
            )}
          </div>

          <h2 className="mt-2 font-display text-xl font-semibold text-on-background sm:text-2xl">
            Gostou deste veículo? Verifique a procedência e o laudo
          </h2>

          <p className="mt-1 text-sm leading-relaxed text-surface-on-variant">
            Acesse os portais oficiais da sua UF e use nosso interpretador local de laudo cautelar
            — sem enviar placa nem documentos para servidores.
          </p>
        </div>

        <span
          aria-hidden="true"
          className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-low text-primary"
        >
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-6 border-t border-outline-variant p-5 panel-enter sm:p-6">
          {/* Passo 1 — Consulta oficial gratuita */}
          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Passo 1 · Consulta oficial gratuita
              </p>
              <h3 className="mt-0.5 text-base font-semibold text-on-background">
                Confira o histórico direto nos portais governamentais
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {officialLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[72px] flex-col justify-between gap-2 rounded-md border border-outline-variant bg-surface-low p-4 text-left hover:border-primary hover:bg-primary-95/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-on-background">{link.title}</span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  </div>
                  <p className="text-xs leading-relaxed text-surface-on-variant">
                    {link.description}
                  </p>
                </a>
              ))}
            </div>

            <div className="rounded-md border border-outline-variant/80 bg-surface-low/60 p-3.5 text-xs leading-relaxed text-surface-on-variant">
              <p className="font-semibold text-on-background">
                Com placa e RENAVAM em mãos, confira em 2 minutos:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>
                  <strong>RENAJUD e restrições judiciais:</strong> bloqueios que impedem transferir
                  ou circular.
                </li>
                <li>
                  <strong>Gravame / financiamento ativo:</strong> exige quitação e baixa antes da
                  transferência.
                </li>
                <li>
                  <strong>Recall pendente e débitos:</strong> IPVA, multas, licenciamento e
                  campanhas gratuitas da montadora.
                </li>
              </ul>
            </div>
          </div>

          {/* Passo 2 — Interpretador de Laudo Cautelar (100% local) */}
          <div className="space-y-4 border-t border-outline-variant pt-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Passo 2 · Interpretador de laudo cautelar ou consulta
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-on-background">
                  Traduza termos técnicos e recalcule a faixa justa na hora
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-container px-2.5 py-1 text-xs font-semibold text-success-on-container">
                <Lock className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                Processado localmente no navegador
              </span>
            </div>

            <div>
              <label
                htmlFor="cautelar-text-input"
                className="block text-xs font-medium text-surface-on-variant"
              >
                Cole aqui o resumo do laudo cautelar ou da consulta DETRAN/SENATRAN (sem precisar
                incluir placa ou CPF):
              </label>
              <textarea
                id="cautelar-text-input"
                rows={4}
                maxLength={MAX_CAUTELAR_TEXT_LENGTH}
                value={rawText}
                onChange={(event) => setRawText(event.target.value)}
                placeholder="Ex.: Laudo aprovado com apontamentos. Sem passagem por leilão. Retoque de pintura na porta traseira direita. Gravame: nada consta. Recall pendente."
                className="mt-2 w-full rounded border border-outline-variant bg-surface-lowest p-3 text-sm text-on-background placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-surface-on-variant">
                  Reconhecemos negações como &ldquo;sem leilão&rdquo; ou &ldquo;nada consta&rdquo;
                  para evitar falsos alertas.
                </span>
                <button
                  type="button"
                  onClick={handleInterpretText}
                  disabled={!rawText.trim()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-on hover:bg-primary-on-container disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FileSearch className="h-4 w-4" aria-hidden="true" />
                  <span>Interpretar laudo</span>
                </button>
              </div>
            </div>

            {/* Achados traduzidos */}
            {parseResult && (
              <div className="space-y-2.5 rounded-md border border-outline-variant bg-surface-low p-4">
                {parseResult.findings.length > 0 ? (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
                      O que encontramos no texto ({parseResult.findings.length})
                    </p>
                    <div className="space-y-2">
                      {parseResult.findings.map((finding) => {
                        const style = FINDING_STYLES[finding.severity];
                        const IconComponent = style.Icon;
                        return (
                          <div
                            key={finding.code}
                            className={`rounded border p-3 text-xs ${style.container}`}
                          >
                            <div className="flex items-start gap-2.5">
                              <IconComponent
                                className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`}
                                aria-hidden="true"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}
                                  >
                                    {style.label}
                                  </span>
                                  <span className="font-semibold">{finding.title}</span>
                                </div>
                                <p className="mt-1 leading-relaxed opacity-90">
                                  {finding.translation}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : parseResult.suggestedStatus === 'aprovado' ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Ótimo sinal! O texto indica laudo aprovado sem apontamentos relevantes.
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-surface-on-variant">
                    Não identificamos termos específicos de laudo nesse texto. Você pode marcar o
                    status e eventuais apontamentos manualmente abaixo.
                  </p>
                )}
              </div>
            )}

            {/* Controles rápidos de status e apontamentos de precificação */}
            <div className="space-y-3 rounded-md border border-outline-variant bg-surface-low/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
                Marque ou confirme o resultado do laudo / consulta
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {INSPECTION_STATUS_OPTIONS.map((opt) => {
                  const isSelected = selectedStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleStatusChange(opt.value)}
                      className={`flex min-h-[52px] flex-col items-start justify-center rounded border px-3 py-2 text-left ${
                        isSelected
                          ? 'border-primary bg-primary-95 text-primary-on-container ring-1 ring-primary/30'
                          : 'border-outline-variant bg-surface-bright text-on-background hover:bg-surface-low'
                      }`}
                    >
                      <span className="text-xs font-semibold">{opt.label}</span>
                      <span className="mt-0.5 text-[11px] opacity-80">{opt.description}</span>
                    </button>
                  );
                })}
              </div>

              {showFlagsPicker && (
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-3">
                  {INSPECTION_FLAG_OPTIONS.map((flagOpt) => {
                    const isChecked = selectedFlags.includes(flagOpt.value);
                    const displayLabel =
                      isMotorcycle && flagOpt.value === 'retoque_pintura'
                        ? 'Retoque / carenagem'
                        : flagOpt.label;
                    return (
                      <label
                        key={flagOpt.value}
                        className={`flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded border px-3 py-2 text-xs font-medium ${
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
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/80 pt-3">
                <span className="text-xs text-surface-on-variant">
                  Recalcula a faixa justa, o termômetro e os alertas mantendo a Avaliação IA já
                  carregada.
                </span>
                <button
                  type="button"
                  onClick={() => void handleApplyClick()}
                  disabled={isRecalculating}
                  className="btn-glass-primary inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {isRecalculating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Atualizando laudo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Aplicar achados e atualizar laudo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
