import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { applyAppSettingsToDocument, loadAppSettings } from './utils/settings';

// Aplica tema, acessibilidade e política de zoom antes da 1ª renderização (sem flash claro/escuro)
applyAppSettingsToDocument(loadAppSettings());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Falha silenciosa: o app continua 100% funcional sem Service Worker
    });
  });
}
