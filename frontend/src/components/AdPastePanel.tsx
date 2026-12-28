import { AlertTriangle, Bike, Car, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import type { VehicleType } from '../types/api';
import type { AdExtractionResult } from '../utils/adParser';
import { formatCurrency, formatMileage } from '../utils/format';

interface AdPastePanelProps {
  adText: string;
  adExtraction: AdExtractionResult | null;
  vehicleType: VehicleType;
  isMotorcycle: boolean;
  autoSwitchedNotice: string | null;
  onAdTextChange: (nextText: string) => void;
  onParseAd: () => void;
}

/**
 * Painel da aba "Colar Anúncio" com processamento 100% local no navegador,
 * exibição dos campos extraídos e sinais de atenção encontrados no texto.
 */
export function AdPastePanel({
  adText,
  adExtraction,
  vehicleType,
  isMotorcycle,
  autoSwitchedNotice,
  onAdTextChange,
  onParseAd,
}: AdPastePanelProps) {
  return (
    <div className="mt-4 rounded-md border border-outline-variant bg-surface-low p-4 sm:p-5 panel-enter">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="ad-text-input" className="text-sm font-semibold text-on-background">
          Cole o texto do anúncio (OLX, Webmotors, Moto.com, WhatsApp...)
        </label>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-container px-2.5 py-1 text-xs font-semibold text-success-on-container">
          <Lock className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          Processado localmente no seu navegador
        </span>
      </div>

      <textarea
        id="ad-text-input"
        rows={4}
        value={adText}
        onChange={(event) => onAdTextChange(event.target.value)}
        placeholder={
          isMotorcycle
            ? 'Ex.: Yamaha Fazer FZ25 2022, 24.000 km, único dono, revisões em dia, manual e chave reserva. São Paulo - SP. R$ 19.500'
            : 'Ex.: VW Polo 1.0 TSI Comfortline 2020/2020, 68.000 km, único dono, revisões em dia, manual e chave reserva. São Paulo - SP. R$ 71.900'
        }
        className="mt-2.5 w-full rounded border border-outline-variant bg-surface-bright p-3 text-sm text-on-background placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-surface-on-variant">
          Extraímos tipo (carro/moto), preço, ano, km, estado e palavras de alerta sem enviar esse
          texto para nenhum servidor.
        </p>
        <button
          type="button"
          onClick={onParseAd}
          disabled={!adText.trim()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-on hover:bg-primary-on-container disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Extrair dados do anúncio</span>
        </button>
      </div>

      {adExtraction && (
        <div className="mt-4 space-y-3 border-t border-outline-variant pt-4">
          {autoSwitchedNotice && (
            <div className="flex items-center gap-2 rounded border border-primary/30 bg-primary-95/70 px-3 py-2 text-xs font-semibold text-primary-on-container">
              {vehicleType === 'motorcycles' ? (
                <Bike className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{autoSwitchedNotice}</span>
            </div>
          )}

          {adExtraction.hasAnyExtractedData ? (
            <>
              {/^\s*https?:\/\/\S+\s*$/i.test(adText) && adExtraction.askingPriceBrl === null && (
                <div className="flex items-start gap-2 rounded border border-warning/30 bg-warning-container/60 px-3 py-2 text-xs leading-relaxed text-warning-on-container">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                  <span>
                    Você colou um <strong>link (URL)</strong>: aproveitamos o que estava no endereço
                    (como marca, modelo ou ano), mas URLs não trazem preço nem quilometragem — e não
                    acessamos portais externos por segurança. Para preencher preço e km
                    automaticamente, copie e cole o <strong>texto do anúncio</strong>.
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs font-semibold text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Dados extraídos e pré-preenchidos abaixo — confira a seleção da FIPE!
                </span>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                {adExtraction.detectedVehicleType && (
                  <span className="rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    Tipo:{' '}
                    <strong>
                      {adExtraction.detectedVehicleType === 'motorcycles' ? 'Moto' : 'Carro'}
                    </strong>
                  </span>
                )}
                {adExtraction.brandHint && (
                  <span className="rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    Marca: <strong>{adExtraction.brandHint}</strong>
                  </span>
                )}
                {adExtraction.modelHint && (
                  <span className="rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    Modelo: <strong>{adExtraction.modelHint}</strong>
                  </span>
                )}
                {adExtraction.modelYear && (
                  <span className="font-numeric rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    Ano: <strong>{adExtraction.modelYear}</strong>
                  </span>
                )}
                {adExtraction.askingPriceBrl !== null && (
                  <span className="font-numeric rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    Pedido: <strong>{formatCurrency(adExtraction.askingPriceBrl)}</strong>
                  </span>
                )}
                {adExtraction.mileageKm !== null && (
                  <span className="font-numeric rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    KM: <strong>{formatMileage(adExtraction.mileageKm)}</strong>
                  </span>
                )}
                {adExtraction.uf && (
                  <span className="rounded-full border border-outline-variant bg-surface-bright px-2.5 py-1">
                    UF: <strong>{adExtraction.uf}</strong>
                  </span>
                )}
              </div>

              {adExtraction.alerts.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-warning">
                    Sinais de atenção encontrados no texto:
                  </p>
                  {adExtraction.alerts.map((alert) => (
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
  );
}
