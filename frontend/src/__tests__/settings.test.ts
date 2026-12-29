import { beforeEach, describe, expect, it } from 'vitest';
import {
  APP_SETTINGS_STORAGE_KEY,
  applyAppSettingsToDocument,
  countModifiedSettings,
  DEFAULT_APP_SETTINGS,
  isSettingModified,
  loadAppSettings,
  sanitizeAppSettings,
  saveAppSettings,
  type AppSettings,
} from '../utils/settings';

describe('settings & hybrid PWA zoom', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-font-scale');
    document.documentElement.removeAttribute('data-colorblind');
    document.documentElement.removeAttribute('data-contrast');
    document.documentElement.removeAttribute('data-reduced-motion');
    document.documentElement.removeAttribute('data-pwa-zoom-lock');

    document.head.innerHTML = `
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="theme-color" content="#29667E" />
    `;
  });

  it('retorna padrões seguros quando não há dados ou o JSON está corrompido', () => {
    expect(loadAppSettings()).toEqual(DEFAULT_APP_SETTINGS);

    window.localStorage.setItem(APP_SETTINGS_STORAGE_KEY, '{invalido');
    expect(loadAppSettings()).toEqual(DEFAULT_APP_SETTINGS);

    const sanitized = sanitizeAppSettings({
      theme: 'neon',
      fontScale: 'gigante',
      defaultUf: 'XX',
      colorblindMode: 'sim',
    });
    expect(sanitized).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('persiste preferências e contabiliza modificações individualmente', () => {
    const custom: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      theme: 'dark',
      fontScale: 'large',
      colorblindMode: true,
      defaultUf: 'MG',
    };
    saveAppSettings(custom);
    const loaded = loadAppSettings();
    expect(loaded).toEqual(custom);
    expect(isSettingModified(loaded, 'theme')).toBe(true);
    expect(isSettingModified(loaded, 'highContrast')).toBe(false);
    expect(countModifiedSettings(loaded)).toBe(4);
  });

  it('aplica política de Zoom Híbrido: trava pinça apenas em PWA standalone quando opção está desligada', () => {
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    expect(viewport).not.toBeNull();

    // 1. Navegador web normal: nunca trava o viewport (preserva acessibilidade na web)
    applyAppSettingsToDocument(DEFAULT_APP_SETTINGS, false);
    expect(document.documentElement.getAttribute('data-pwa-zoom-lock')).toBeNull();
    expect(viewport?.getAttribute('content')).toBe('width=device-width, initial-scale=1.0');

    // 2. App instalado (standalone) com padrão (allowStandalonePinchZoom = false): trava zoom acidental
    applyAppSettingsToDocument(DEFAULT_APP_SETTINGS, true);
    expect(document.documentElement.getAttribute('data-pwa-zoom-lock')).toBe('true');
    expect(viewport?.getAttribute('content')).toContain('user-scalable=no');

    // 3. App instalado (standalone) com usuário liberando zoom nas Configurações: destrava novamente
    applyAppSettingsToDocument(
      { ...DEFAULT_APP_SETTINGS, allowStandalonePinchZoom: true },
      true,
    );
    expect(document.documentElement.getAttribute('data-pwa-zoom-lock')).toBeNull();
    expect(viewport?.getAttribute('content')).toBe('width=device-width, initial-scale=1.0');
  });

  it('aplica tema escuro, escala de fonte, daltonismo, alto contraste e redução de movimento no documento', () => {
    applyAppSettingsToDocument(
      {
        ...DEFAULT_APP_SETTINGS,
        theme: 'dark',
        fontScale: 'xlarge',
        colorblindMode: true,
        highContrast: true,
        reducedMotion: true,
      },
      false,
    );

    const root = document.documentElement;
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-font-scale')).toBe('xlarge');
    expect(root.getAttribute('data-colorblind')).toBe('true');
    expect(root.getAttribute('data-contrast')).toBe('high');
    expect(root.getAttribute('data-reduced-motion')).toBe('true');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#0D1419',
    );
  });
});
