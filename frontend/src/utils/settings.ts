import { BRAZILIAN_UFS, type UF } from '../types/api';

export type ThemePreference = 'light' | 'dark' | 'system';
export type FontScale = 'normal' | 'large' | 'xlarge';

export type DefaultUfPreference = UF | '';

export interface AppSettings {
  theme: ThemePreference;
  fontScale: FontScale;
  colorblindMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  /** Em PWA instalado (standalone), mantém o zoom de pinça bloqueado por padrão (false). */
  allowStandalonePinchZoom: boolean;
  defaultUf: DefaultUfPreference;
}

export type AppSettingKey = keyof AppSettings;

export const APP_SETTINGS_STORAGE_KEY = 'autojusto:v1:settings';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'light',
  fontScale: 'normal',
  colorblindMode: false,
  highContrast: false,
  reducedMotion: false,
  allowStandalonePinchZoom: false,
  defaultUf: '',
};

const VALID_THEMES: readonly ThemePreference[] = ['light', 'dark', 'system'];
const VALID_FONT_SCALES: readonly FontScale[] = ['normal', 'large', 'xlarge'];
const VALID_UFS = new Set<string>(BRAZILIAN_UFS);

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignora falhas de acesso em modo privado restrito
  }
}

export function sanitizeAppSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;

  const theme =
    typeof obj.theme === 'string' && VALID_THEMES.includes(obj.theme as ThemePreference)
      ? (obj.theme as ThemePreference)
      : DEFAULT_APP_SETTINGS.theme;

  const fontScale =
    typeof obj.fontScale === 'string' && VALID_FONT_SCALES.includes(obj.fontScale as FontScale)
      ? (obj.fontScale as FontScale)
      : DEFAULT_APP_SETTINGS.fontScale;

  const defaultUf: DefaultUfPreference =
    obj.defaultUf === ''
      ? ''
      : typeof obj.defaultUf === 'string' && VALID_UFS.has(obj.defaultUf)
        ? (obj.defaultUf as UF)
        : DEFAULT_APP_SETTINGS.defaultUf;

  return {
    theme,
    fontScale,
    colorblindMode:
      typeof obj.colorblindMode === 'boolean'
        ? obj.colorblindMode
        : DEFAULT_APP_SETTINGS.colorblindMode,
    highContrast:
      typeof obj.highContrast === 'boolean'
        ? obj.highContrast
        : DEFAULT_APP_SETTINGS.highContrast,
    reducedMotion:
      typeof obj.reducedMotion === 'boolean'
        ? obj.reducedMotion
        : DEFAULT_APP_SETTINGS.reducedMotion,
    allowStandalonePinchZoom:
      typeof obj.allowStandalonePinchZoom === 'boolean'
        ? obj.allowStandalonePinchZoom
        : DEFAULT_APP_SETTINGS.allowStandalonePinchZoom,
    defaultUf,
  };
}

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_APP_SETTINGS };
  const raw = safeGetItem(APP_SETTINGS_STORAGE_KEY);
  if (!raw) return { ...DEFAULT_APP_SETTINGS };
  try {
    return sanitizeAppSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  safeSetItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function isSettingModified<K extends AppSettingKey>(
  settings: AppSettings,
  key: K,
): boolean {
  return settings[key] !== DEFAULT_APP_SETTINGS[key];
}

export function countModifiedSettings(settings: AppSettings): number {
  return (Object.keys(DEFAULT_APP_SETTINGS) as AppSettingKey[]).filter((key) =>
    isSettingModified(settings, key),
  ).length;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const displayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return displayStandalone || iosStandalone;
}

export function resolveEffectiveTheme(theme: ThemePreference): 'light' | 'dark' {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

const DEFAULT_VIEWPORT_CONTENT = 'width=device-width, initial-scale=1.0';
const STANDALONE_LOCKED_VIEWPORT_CONTENT =
  'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';

/**
 * Aplica tema, escala de fonte, daltonismo, alto contraste, redução de movimento
 * e a política de Zoom Híbrido diretamente no documento HTML.
 */
export function applyAppSettingsToDocument(
  settings: AppSettings,
  standaloneOverride?: boolean,
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effectiveTheme = resolveEffectiveTheme(settings.theme);

  if (effectiveTheme === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else {
    root.removeAttribute('data-theme');
  }

  if (settings.fontScale === 'normal') {
    root.removeAttribute('data-font-scale');
  } else {
    root.setAttribute('data-font-scale', settings.fontScale);
  }

  if (settings.colorblindMode) {
    root.setAttribute('data-colorblind', 'true');
  } else {
    root.removeAttribute('data-colorblind');
  }

  if (settings.highContrast) {
    root.setAttribute('data-contrast', 'high');
  } else {
    root.removeAttribute('data-contrast');
  }

  if (settings.reducedMotion) {
    root.setAttribute('data-reduced-motion', 'true');
  } else {
    root.removeAttribute('data-reduced-motion');
  }

  // Modo Híbrido de zoom: trava pinça acidental apenas no PWA instalado (salvo se usuário liberar)
  const standalone = standaloneOverride ?? isStandalonePwa();
  const shouldLockPinchZoom = standalone && !settings.allowStandalonePinchZoom;

  if (shouldLockPinchZoom) {
    root.setAttribute('data-pwa-zoom-lock', 'true');
  } else {
    root.removeAttribute('data-pwa-zoom-lock');
  }

  const viewportMeta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (viewportMeta) {
    viewportMeta.setAttribute(
      'content',
      shouldLockPinchZoom ? STANDALONE_LOCKED_VIEWPORT_CONTENT : DEFAULT_VIEWPORT_CONTENT,
    );
  }

  // Atualiza a cor da barra de status do celular no modo claro/escuro
  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', effectiveTheme === 'dark' ? '#0D1419' : '#29667E');
  }
}

export function isReducedMotionActive(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-reduced-motion') === 'true') {
    return true;
  }
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
