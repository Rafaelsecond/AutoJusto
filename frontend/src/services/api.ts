import type {
  ApiErrorEnvelope,
  DossierRequest,
  DossierResponse,
  EvaluationRequest,
  EvaluationResponse,
  FipeListResponse,
  FipePriceResponse,
  HealthResponse,
  VehicleType,
} from '../types/api';

const DEFAULT_API_BASE_URL = 'http://localhost:8000';
const DEFAULT_TIMEOUT_MS = 65000;

export interface AutoJustoRuntimeConfig {
  API_BASE_URL?: string;
}

declare global {
  interface Window {
    __AUTOJUSTO_CONFIG__?: AutoJustoRuntimeConfig;
  }
}

export function getApiBaseUrl(): string {
  const runtimeUrl =
    typeof window !== 'undefined'
      ? window.__AUTOJUSTO_CONFIG__?.API_BASE_URL?.trim()
      : undefined;
  const buildTimeUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  const resolved = runtimeUrl || buildTimeUrl || DEFAULT_API_BASE_URL;
  return resolved.replace(/\/+$/, '');
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly isNetworkError: boolean;

  constructor(options: {
    message: string;
    status: number;
    code: string;
    requestId?: string;
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
    this.isNetworkError = Boolean(options.isNetworkError);
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS, signal } = options;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      window.clearTimeout(timeoutId);
      throw new ApiClientError({
        message: 'Requisição cancelada.',
        status: 0,
        code: 'ABORTED',
      });
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const url = `${getApiBaseUrl()}${path}`;

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const headerRequestId = response.headers.get('X-Request-ID') ?? undefined;

    if (!response.ok) {
      let envelope: ApiErrorEnvelope | null = null;
      try {
        envelope = (await response.json()) as ApiErrorEnvelope;
      } catch {
        envelope = null;
      }

      const errorMessage =
        envelope?.error?.message ||
        (response.status === 429
          ? 'Muitas consultas em sequência. Aguarde alguns segundos e tente novamente.'
          : response.status >= 500
            ? 'O servidor encontrou uma instabilidade temporária. Tente novamente em instantes.'
            : 'Não foi possível concluir a solicitação. Confira os dados informados.');

      throw new ApiClientError({
        message: errorMessage,
        status: response.status,
        code: envelope?.error?.code || `HTTP_${response.status}`,
        requestId: envelope?.error?.request_id || headerRequestId,
      });
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError({
        message:
          'O servidor demorou para responder (pode estar acordando após um período sem uso). Tente novamente em alguns segundos.',
        status: 0,
        code: 'TIMEOUT',
        isNetworkError: true,
      });
    }

    throw new ApiClientError({
      message:
        'Não conseguimos conectar ao servidor do AutoJusto agora. Confira se o backend está rodando e tente novamente.',
      status: 0,
      code: 'NETWORK_OFFLINE',
      isNetworkError: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export function fetchFipeBrands(
  vehicleType: VehicleType = 'cars',
  signal?: AbortSignal,
): Promise<FipeListResponse> {
  return requestJson<FipeListResponse>(
    `/api/v1/fipe/brands?vehicle_type=${encodeURIComponent(vehicleType)}`,
    { timeoutMs: DEFAULT_TIMEOUT_MS, signal },
  );
}

export function fetchFipeModels(
  brandCode: string,
  vehicleType: VehicleType = 'cars',
  signal?: AbortSignal,
): Promise<FipeListResponse> {
  return requestJson<FipeListResponse>(
    `/api/v1/fipe/brands/${encodeURIComponent(brandCode)}/models?vehicle_type=${encodeURIComponent(vehicleType)}`,
    { timeoutMs: DEFAULT_TIMEOUT_MS, signal },
  );
}

export function fetchFipeYears(
  brandCode: string,
  modelCode: string,
  vehicleType: VehicleType = 'cars',
  signal?: AbortSignal,
): Promise<FipeListResponse> {
  return requestJson<FipeListResponse>(
    `/api/v1/fipe/brands/${encodeURIComponent(brandCode)}/models/${encodeURIComponent(modelCode)}/years?vehicle_type=${encodeURIComponent(vehicleType)}`,
    { timeoutMs: DEFAULT_TIMEOUT_MS, signal },
  );
}

export function fetchFipePrice(
  brandCode: string,
  modelCode: string,
  yearCode: string,
  vehicleType: VehicleType = 'cars',
  signal?: AbortSignal,
): Promise<FipePriceResponse> {
  return requestJson<FipePriceResponse>(
    `/api/v1/fipe/brands/${encodeURIComponent(brandCode)}/models/${encodeURIComponent(modelCode)}/years/${encodeURIComponent(yearCode)}?vehicle_type=${encodeURIComponent(vehicleType)}`,
    { timeoutMs: DEFAULT_TIMEOUT_MS, signal },
  );
}

export function evaluateVehicle(
  payload: EvaluationRequest,
  signal?: AbortSignal,
): Promise<EvaluationResponse> {
  return requestJson<EvaluationResponse>('/api/v1/evaluations', {
    method: 'POST',
    body: payload,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    signal,
  });
}

export function fetchAiDossier(
  payload: DossierRequest,
  signal?: AbortSignal,
): Promise<DossierResponse> {
  return requestJson<DossierResponse>('/api/v1/dossier', {
    method: 'POST',
    body: payload,
    timeoutMs: 70000,
    signal,
  });
}

export const api = {
  checkHealth(signal?: AbortSignal): Promise<HealthResponse> {
    return requestJson<HealthResponse>('/api/v1/health', { timeoutMs: DEFAULT_TIMEOUT_MS, signal });
  },

  fetchFipeBrands,
  fetchFipeModels,
  fetchFipeYears,
  fetchFipePrice,
  evaluateVehicle,
  fetchAiDossier,

  // Aliases preservados para retrocompatibilidade interna
  getFipeBrands: fetchFipeBrands,
  getFipeModels: fetchFipeModels,
  getFipeYears: fetchFipeYears,
  getFipePrice: fetchFipePrice,
  fetchDossier: fetchAiDossier,
};
