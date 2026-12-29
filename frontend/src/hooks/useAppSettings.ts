import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  applyAppSettingsToDocument,
  countModifiedSettings,
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  saveAppSettings,
  type AppSettingKey,
  type AppSettings,
} from '../utils/settings';

export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());

  useEffect(() => {
    applyAppSettingsToDocument(settings);
    saveAppSettings(settings);
  }, [settings]);

  // Reage automaticamente se o usuário alternar o tema do SO (quando em "Automático") ou modo PWA
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');

    const syncDocument = () => {
      applyAppSettingsToDocument(settings);
    };

    colorSchemeQuery.addEventListener?.('change', syncDocument);
    standaloneQuery.addEventListener?.('change', syncDocument);
    return () => {
      colorSchemeQuery.removeEventListener?.('change', syncDocument);
      standaloneQuery.removeEventListener?.('change', syncDocument);
    };
  }, [settings]);

  const updateSetting = useCallback(
    <K extends AppSettingKey>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
    },
    [],
  );

  const resetSetting = useCallback(<K extends AppSettingKey>(key: K) => {
    setSettings((prev) =>
      prev[key] === DEFAULT_APP_SETTINGS[key]
        ? prev
        : { ...prev, [key]: DEFAULT_APP_SETTINGS[key] },
    );
  }, []);

  const resetAllSettings = useCallback(() => {
    setSettings({ ...DEFAULT_APP_SETTINGS });
  }, []);

  const modifiedCount = useMemo(() => countModifiedSettings(settings), [settings]);

  return {
    settings,
    modifiedCount,
    updateSetting,
    resetSetting,
    resetAllSettings,
  };
}
