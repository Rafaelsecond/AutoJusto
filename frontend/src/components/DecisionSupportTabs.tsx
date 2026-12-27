import { useState } from 'react';
import {
  ArrowRight,
  ClipboardCheck,
  ExternalLink,
  Receipt,
  SearchCheck,
} from 'lucide-react';
import type { EvaluationResponse } from '../types/api';
import { formatCurrency, formatPercent, UF_NAMES } from '../utils/format';
import { isSafeMarketUrl } from '../utils/marketLinks';

interface DecisionSupportTabsProps {
  evaluation: EvaluationResponse;
  checklistCheckedCount: number;
  checklistTotalCount: number;
  onOpenChecklist: () => void;
}

type SupportTab = 'costs' | 'checklist' | 'market';

export function DecisionSupportTabs({
  evaluation,
  checklistCheckedCount,
  checklistTotalCount,
  onOpenChecklist,
}: DecisionSupportTabsProps) {
  const [activeTab, setActiveTab] = useState<SupportTab>('costs');
  const { initial_costs, market_links } = evaluation;
  const isMotorcycle = (evaluation.vehicle.vehicle_type ?? 'cars') === 'motorcycles';
  const safeMarketLinks = market_links.filter((link) => isSafeMarketUrl(link.url));
  const checklistPercent =
    checklistTotalCount > 0 ? Math.round((checklistCheckedCount / checklistTotalCount) * 100) : 0;

  return (
    <section
      aria-label="Ferramentas de apoio à decisão"
      className="rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-surface-on-variant">
          Apoio prático para decidir
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-on-background">
          Custos iniciais, vistoria e anúncios reais
        </h2>
      </div>

      <div
        role="tablist"
        aria-label="Abas de apoio à decisão"
        className="mt-4 flex flex-wrap gap-2 border-b border-outline-variant pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'costs'}
          onClick={() => setActiveTab('costs')}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sm:text-sm ${
            activeTab === 'costs'
              ? 'bg-primary text-primary-on'
              : 'bg-surface-low text-surface-on-variant hover:bg-surface-container hover:text-on-background'
          }`}
        >
          <Receipt className="h-4 w-4" aria-hidden="true" />
          <span>Custos Iniciais</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'checklist'}
          onClick={() => setActiveTab('checklist')}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sm:text-sm ${
            activeTab === 'checklist'
              ? 'bg-primary text-primary-on'
              : 'bg-surface-low text-surface-on-variant hover:bg-surface-container hover:text-on-background'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          <span>Checklist de Vistoria</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'market'}
          onClick={() => setActiveTab('market')}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold sm:text-sm ${
            activeTab === 'market'
              ? 'bg-primary text-primary-on'
              : 'bg-surface-low text-surface-on-variant hover:bg-surface-container hover:text-on-background'
          }`}
        >
          <SearchCheck className="h-4 w-4" aria-hidden="true" />
          <span>Conferir Anúncios Reais</span>
        </button>
      </div>

      {/* Aba 1: Custos Iniciais */}
      {activeTab === 'costs' && (
        <div className="mt-5 panel-enter">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-outline-variant bg-surface-low p-4">
              <p className="text-xs font-medium text-surface-on-variant">
                IPVA estimado ({initial_costs.uf} ·{' '}
                <span className="font-numeric">
                  {formatPercent(initial_costs.ipva_rate_percent, false)}
                </span>
                )
              </p>
              <p className="font-numeric mt-1 text-lg font-semibold text-on-background">
                {formatCurrency(initial_costs.estimated_ipva_brl)}
              </p>
              <p className="mt-1 text-xs text-surface-on-variant">
                Alíquota de referência em {UF_NAMES[initial_costs.uf]}
              </p>
            </div>

            <div className="rounded-md border border-outline-variant bg-surface-low p-4">
              <p className="text-xs font-medium text-surface-on-variant">Transferência e vistoria</p>
              <p className="font-numeric mt-1 text-lg font-semibold text-on-background">
                {formatCurrency(initial_costs.transfer_fee_brl)}
              </p>
              <p className="mt-1 text-xs text-surface-on-variant">
                Taxa estimada do DETRAN estadual
              </p>
            </div>

            <div className="rounded-md border border-outline-variant bg-surface-low p-4">
              <p className="text-xs font-medium text-surface-on-variant">
                Reserva preventiva (3%)
              </p>
              <p className="font-numeric mt-1 text-lg font-semibold text-on-background">
                {formatCurrency(initial_costs.preventive_reserve_brl)}
              </p>
              <p className="mt-1 text-xs text-surface-on-variant">
                Óleo, filtros, fluídos e revisões pós-compra
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/25 bg-primary-95/50 px-4 py-3.5">
            <div>
              <p className="text-sm font-semibold text-primary-on-container">
                Total estimado para sair rodando sem sustos
              </p>
              <p className="text-xs text-primary-on-container/80">
                Além do valor de compra do veículo
              </p>
            </div>
            <p className="font-numeric text-xl font-semibold text-primary-on-container">
              {formatCurrency(initial_costs.total_estimated_brl)}
            </p>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-surface-on-variant">
            {initial_costs.disclaimer}
          </p>
        </div>
      )}

      {/* Aba 2: Prévia do Checklist de Vistoria */}
      {activeTab === 'checklist' && (
        <div className="mt-5 panel-enter">
          <div className="rounded-md border border-outline-variant bg-surface-low p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-on-background">
                  Checklist presencial pronto para levar no celular
                </h3>
                <p className="mt-1 text-sm text-surface-on-variant">
                  {isMotorcycle
                    ? 'Documentação, sinais de queda, kit relação, freios, test-drive e os pontos crônicos desta moto reunidos em um só lugar — salvos no seu navegador.'
                    : 'Documentação, lataria, motor, elétrica, test-drive e os pontos crônicos deste modelo reunidos em um só lugar — salvos no seu navegador.'}
                </p>
              </div>
              <span className="font-numeric rounded-full bg-surface-bright px-3 py-1 text-xs font-semibold text-primary border border-outline-variant">
                {checklistCheckedCount} de {checklistTotalCount} ({checklistPercent}%)
              </span>
            </div>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${checklistPercent}%` }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-surface-on-variant">
                Ideal para marcar item por item quando estiver na frente{' '}
                {isMotorcycle ? 'da moto' : 'do veículo'}.
              </p>
              <button
                type="button"
                onClick={onOpenChecklist}
                className="inline-flex min-h-[44px] items-center gap-2 rounded bg-primary px-4 py-2.5 text-sm font-semibold text-primary-on hover:bg-primary-on-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span>Abrir checklist presencial</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Aba 3: Conferir Anúncios Reais */}
      {activeTab === 'market' && (
        <div className="mt-5 panel-enter">
          <p className="text-sm text-surface-on-variant">
            Compare na prática quanto outros vendedores estão pedindo por este mesmo modelo e ano
            nos principais portais do Brasil:
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {safeMarketLinks.map((link) => (
              <a
                key={link.portal}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[52px] items-center justify-between gap-3 rounded-md border border-outline-variant bg-surface-low px-4 py-3 text-sm font-semibold text-on-background hover:border-primary hover:bg-primary-95/40 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span>Ver ofertas em {link.portal}</span>
                <ExternalLink className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
