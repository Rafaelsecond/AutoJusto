import { useEffect, type ReactNode } from 'react';
import {
  Contrast,
  Eye,
  MapPin,
  Monitor,
  Moon,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Type,
  X,
  ZoomIn,
} from 'lucide-react';
import { BRAZILIAN_UFS } from '../types/api';
import { UF_NAMES } from '../utils/format';
import {
  isSettingModified,
  type AppSettingKey,
  type AppSettings,
  type DefaultUfPreference,
  type FontScale,
  type ThemePreference,
} from '../utils/settings';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  modifiedCount: number;
  onUpdateSetting: <K extends AppSettingKey>(key: K, value: AppSettings[K]) => void;
  onResetSetting: <K extends AppSettingKey>(key: K) => void;
  onResetAll: () => void;
  onClose: () => void;
}

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Escuro', Icon: Moon },
  { value: 'system', label: 'Automático', Icon: Monitor },
];

const FONT_SCALE_OPTIONS: { value: FontScale; label: string; sample: string }[] = [
  { value: 'normal', label: 'Normal', sample: 'Aa' },
  { value: 'large', label: 'Grande', sample: 'Aa' },
  { value: 'xlarge', label: 'Extra', sample: 'Aa' },
];

interface SettingRowProps {
  icon: ReactNode;
  title: string;
  description: string;
  isModified: boolean;
  resetLabel?: string;
  onReset?: () => void;
  children: ReactNode;
}

function SettingRow({
  icon,
  title,
  description,
  isModified,
  resetLabel,
  onReset,
  children,
}: SettingRowProps) {
  return (
    <div className="rounded-md border border-outline-variant bg-surface-low p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-bright text-primary ring-1 ring-outline-variant/80">
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold text-on-background">{title}</p>
              {isModified && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                />
              )}
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-surface-on-variant">{description}</p>
          </div>
        </div>

        {/* Botão discreto ↺ à direita apenas nas opções de múltipla escolha */}
        {onReset && resetLabel && (
          <button
            type="button"
            onClick={onReset}
            disabled={!isModified}
            title={isModified ? resetLabel : 'Já está no padrão'}
            aria-label={resetLabel}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              isModified
                ? 'border-outline-variant bg-surface-bright text-surface-on-variant hover:border-primary hover:bg-primary-95 hover:text-primary'
                : 'cursor-default border-transparent text-surface-on-variant/25'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-3">{children}</div>
    </div>
  );
}

interface SwitchControlProps {
  id: string;
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
}

function SwitchControl({ id, checked, label, onChange }: SwitchControlProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-md border border-outline-variant/80 bg-surface-bright px-3 py-2 text-left hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className="text-xs font-medium text-on-background">
        {checked ? 'Ativado' : 'Desativado'}
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-primary' : 'bg-surface-highest'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-surface-bright shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsModal({
  isOpen,
  settings,
  modifiedCount,
  onUpdateSetting,
  onResetSetting,
  onResetAll,
  onClose,
}: SettingsModalProps) {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="panel-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-bright shadow-xl">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant px-5 py-4 sm:px-6">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preferências salvas neste aparelho</span>
            </p>
            <h2
              id="settings-modal-title"
              className="mt-1 font-display text-2xl font-semibold text-on-background"
            >
              Configurações e acessibilidade
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-lowest text-surface-on-variant hover:bg-surface-low hover:text-on-background focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo com rolagem suave */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          {/* Grupo 1: Aparência e acessibilidade */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-surface-on-variant">
              Acessibilidade e aparência
            </h3>

            {/* 1. Aparência / Dark Mode */}
            <SettingRow
              icon={<Moon className="h-4 w-4" aria-hidden="true" />}
              title="Aparência"
              description="Escolha tema claro, escuro ou acompanhe o modo do seu aparelho."
              isModified={isSettingModified(settings, 'theme')}
              resetLabel="Restaurar aparência padrão"
              onReset={() => onResetSetting('theme')}
            >
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Aparência">
                {THEME_OPTIONS.map(({ value, label, Icon }) => {
                  const active = settings.theme === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onUpdateSetting('theme', value)}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? 'border-primary bg-primary text-primary-on shadow-sm'
                          : 'border-outline-variant bg-surface-bright text-on-background hover:border-primary/50 hover:bg-surface-container'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </SettingRow>

            {/* 2. Tamanho do texto */}
            <SettingRow
              icon={<Type className="h-4 w-4" aria-hidden="true" />}
              title="Tamanho do texto"
              description="Aumenta letras, valores e botões proporcionalmente em toda a interface."
              isModified={isSettingModified(settings, 'fontScale')}
              resetLabel="Restaurar tamanho do texto padrão"
              onReset={() => onResetSetting('fontScale')}
            >
              <div
                className="grid grid-cols-3 gap-1.5"
                role="radiogroup"
                aria-label="Tamanho do texto"
              >
                {FONT_SCALE_OPTIONS.map(({ value, label, sample }) => {
                  const active = settings.fontScale === value;
                  const sampleSize =
                    value === 'normal' ? 'text-xs' : value === 'large' ? 'text-sm' : 'text-base';
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onUpdateSetting('fontScale', value)}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? 'border-primary bg-primary text-primary-on shadow-sm'
                          : 'border-outline-variant bg-surface-bright text-on-background hover:border-primary/50 hover:bg-surface-container'
                      }`}
                    >
                      <span className={`font-display font-semibold ${sampleSize}`}>{sample}</span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </SettingRow>

            {/* 3. Modo Daltonismo */}
            <SettingRow
              icon={<Eye className="h-4 w-4" aria-hidden="true" />}
              title="Modo daltonismo"
              description="Substitui verde e vermelho do termômetro, alertas e gráfico FIPE por azul, âmbar e laranja de alto contraste."
              isModified={isSettingModified(settings, 'colorblindMode')}
            >
              <div className="space-y-2">
                <SwitchControl
                  id="setting-colorblind"
                  checked={settings.colorblindMode}
                  label="Ativar modo daltonismo"
                  onChange={(next) => onUpdateSetting('colorblindMode', next)}
                />
                {/* Amostra discreta das cores semânticas ativas */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1 rounded-full bg-great-deal-container px-2 py-0.5 text-great-deal-on-container">
                    <span className="h-2 w-2 rounded-full bg-great-deal" />
                    Oportunidade
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning-container px-2 py-0.5 text-warning-on-container">
                    <span className="h-2 w-2 rounded-full bg-warning" />
                    Atenção
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-error-container px-2 py-0.5 text-error-on-container">
                    <span className="h-2 w-2 rounded-full bg-error" />
                    Alerta alto
                  </span>
                </div>
              </div>
            </SettingRow>

            {/* 4. Alto Contraste */}
            <SettingRow
              icon={<Contrast className="h-4 w-4" aria-hidden="true" />}
              title="Alto contraste"
              description="Reforça bordas, textos secundários e destaque de foco para leitura sob sol forte ou baixa visão."
              isModified={isSettingModified(settings, 'highContrast')}
            >
              <SwitchControl
                id="setting-high-contrast"
                checked={settings.highContrast}
                label="Ativar alto contraste"
                onChange={(next) => onUpdateSetting('highContrast', next)}
              />
            </SettingRow>

            {/* 5. Reduzir animações */}
            <SettingRow
              icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              title="Reduzir animações"
              description="Minimiza transições de tela, efeito liquid glass e movimentos suaves."
              isModified={isSettingModified(settings, 'reducedMotion')}
            >
              <SwitchControl
                id="setting-reduced-motion"
                checked={settings.reducedMotion}
                label="Reduzir animações"
                onChange={(next) => onUpdateSetting('reducedMotion', next)}
              />
            </SettingRow>

            {/* 6. Permitir zoom de pinça no app instalado */}
            <SettingRow
              icon={<ZoomIn className="h-4 w-4" aria-hidden="true" />}
              title="Permitir zoom de pinça no app"
              description="No app instalado, o zoom acidental fica bloqueado por padrão. Ative se quiser ampliar telas com dois dedos."
              isModified={isSettingModified(settings, 'allowStandalonePinchZoom')}
            >
              <SwitchControl
                id="setting-pinch-zoom"
                checked={settings.allowStandalonePinchZoom}
                label="Permitir zoom de pinça no app instalado"
                onChange={(next) => onUpdateSetting('allowStandalonePinchZoom', next)}
              />
            </SettingRow>
          </div>

          {/* Grupo 2: Preferências do avaliador */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-surface-on-variant">
              Preferências do avaliador
            </h3>

            {/* 7. Estado padrão (UF) */}
            <SettingRow
              icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
              title="Estado padrão (UF)"
              description="Escolha seu estado para pré-preencher automaticamente em novas pesquisas (cálculo de IPVA e liquidez)."
              isModified={isSettingModified(settings, 'defaultUf')}
              resetLabel="Limpar estado padrão"
              onReset={() => onResetSetting('defaultUf')}
            >
              <select
                id="setting-default-uf"
                aria-label="Estado padrão (UF)"
                value={settings.defaultUf}
                onChange={(event) =>
                  onUpdateSetting('defaultUf', event.target.value as DefaultUfPreference)
                }
                className="min-h-[42px] w-full rounded-md border border-outline-variant bg-surface-bright px-3 py-2 text-sm text-on-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
              >
                <option value="">Selecione seu estado (opcional)</option>
                {BRAZILIAN_UFS.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf} — {UF_NAMES[uf]}
                  </option>
                ))}
              </select>
            </SettingRow>
          </div>
        </div>

        {/* Rodapé com Reset Geral + Concluir */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant bg-surface-low px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onResetAll}
            disabled={modifiedCount === 0}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              modifiedCount > 0
                ? 'border-outline-variant bg-surface-bright text-on-background hover:border-primary hover:bg-primary-95 hover:text-primary'
                : 'cursor-not-allowed border-outline-variant/60 bg-surface-low text-surface-on-variant/45'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Restaurar padrões{modifiedCount > 0 ? ` (${modifiedCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="btn-glass-primary inline-flex min-h-[40px] items-center rounded-md px-5 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
