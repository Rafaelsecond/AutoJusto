import { useEffect } from 'react';
import { Calculator, ShieldCheck, Sparkles, Lock, X } from 'lucide-react';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ isOpen, onClose }: HowItWorksModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="panel-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-outline-variant bg-surface-bright p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Transparência total
            </p>
            <h2
              id="how-it-works-title"
              className="mt-1 font-display text-2xl font-semibold text-on-background sm:text-3xl"
            >
              Como o AutoJusto faz a conta
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar explicação"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-lowest text-surface-on-variant hover:bg-surface-low hover:text-on-background focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-surface-on-variant">
          <div className="rounded-md border border-outline-variant bg-surface-low p-4">
            <div className="flex items-center gap-2 font-semibold text-on-background">
              <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>1. Base oficial + ajustes linha a linha</span>
            </div>
            <p className="mt-1.5">
              Partimos do valor oficial da <strong>Tabela FIPE</strong> para a marca, modelo e ano
              escolhidos. A partir daí, aplicamos ajustes claros para quilometragem (comparando com
              a média de 13.500 km/ano), conservação, histórico de manutenção, laudo cautelar e
              liquidez da sua UF. Cada centavo somado ou descontado aparece aberto no seu laudo.
            </p>
          </div>

          <div className="rounded-md border border-outline-variant bg-surface-low p-4">
            <div className="flex items-center gap-2 font-semibold text-on-background">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>2. Dossiê Inteligente por IA (em paralelo)</span>
            </div>
            <p className="mt-1.5">
              Enquanto os números carregam na hora, nossa camada de IA busca um resumo qualitativo do
              modelo: pontos fortes, pontos de atenção crônicos e dicas práticas de negociação. Se a
              IA estiver indisponível no momento, o cálculo de preço, os custos iniciais e o
              checklist continuam funcionando normalmente.
            </p>
          </div>

          <div className="rounded-md border border-outline-variant bg-surface-low p-4">
            <div className="flex items-center gap-2 font-semibold text-on-background">
              <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>3. Privacidade no modo "Colar Anúncio"</span>
            </div>
            <p className="mt-1.5">
              Quando você cola o texto de um anúncio, a leitura acontece{' '}
              <strong>100% no seu navegador</strong>. Nenhum texto livre, telefone, link ou dado
              pessoal é enviado ao servidor. O seu Comparador e o Checklist também ficam salvos só no
              seu aparelho.
            </p>
          </div>

          <div className="rounded-md border border-warning/30 bg-warning-container p-4 text-warning-on-container">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-warning" aria-hidden="true" />
              <span>Importante antes de fechar negócio</span>
            </div>
            <p className="mt-1.5">
              O AutoJusto é uma ferramenta de apoio à negociação. Ele não substitui uma vistoria
              mecânica presencial, consulta oficial no DETRAN nem um laudo cautelar certificado.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded bg-primary px-5 py-2.5 text-sm font-semibold text-primary-on hover:bg-primary-on-container focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Entendi, voltar ao app
          </button>
        </div>
      </div>
    </div>
  );
}
