import { afterEach, describe, expect, it, vi } from 'vitest';
import { getApiBaseUrl } from '../services/api';

describe('getApiBaseUrl (config runtime Cloud Run)', () => {
  afterEach(() => {
    delete window.__AUTOJUSTO_CONFIG__;
    vi.unstubAllEnvs();
  });

  it('prioriza window.__AUTOJUSTO_CONFIG__.API_BASE_URL sobre VITE_API_BASE_URL e remove barras finais', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://build-time.example.com/');
    window.__AUTOJUSTO_CONFIG__ = {
      API_BASE_URL: '  https://api.autojusto.run.app///  ',
    };

    expect(getApiBaseUrl()).toBe('https://api.autojusto.run.app');
  });

  it('usa fallback de VITE_API_BASE_URL quando config runtime estiver ausente ou vazia', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://staging-api.example.com/');
    window.__AUTOJUSTO_CONFIG__ = { API_BASE_URL: '   ' };

    expect(getApiBaseUrl()).toBe('https://staging-api.example.com');
  });

  it('retorna http://localhost:8000 quando nenhuma configuração está definida', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    delete window.__AUTOJUSTO_CONFIG__;

    expect(getApiBaseUrl()).toBe('http://localhost:8000');
  });
});
