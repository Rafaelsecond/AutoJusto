import {
  BRAZILIAN_UFS,
  type ChecklistProgress,
  type ChronicSeverity,
  type DossierResponse,
  type EvaluationResponse,
  type SavedComparisonItem,
  type UF,
  type VehicleType,
} from '../types/api';
import type { BudgetsBackupPayload, SavedBudget } from '../types/budget';
import { createInitialFormDraft, type VehicleFormDraft } from '../types/form';
import { isSafeMarketUrl, isSafeVisualReferenceUrl } from './marketLinks';

export const MAX_COMPARISON_ITEMS = 4;
export const MAX_SAVED_BUDGETS = 20;
export const MAX_NICKNAME_LENGTH = 60;
export const MAX_BACKUP_BYTES = 1_048_576; // 1 MB

export const FORM_DRAFT_STORAGE_KEY = 'autojusto:form_draft:v1';
export const SAVED_BUDGETS_STORAGE_KEY = 'autojusto:saved_budgets:v1';

const STORAGE_KEYS = {
  COMPARISONS: 'autojusto:v1:comparisons',
  LAST_EVALUATION: 'autojusto:v1:last-evaluation',
  CHECKLIST_PREFIX: 'autojusto:v1:checklist:',
} as const;

const VALID_UF_SET = new Set<string>(BRAZILIAN_UFS);

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignora falhas de acesso ao localStorage em modo privado restrito
  }
}

export function sanitizeNickname(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NICKNAME_LENGTH);
}

// ============================================================================
// Comparador (até 4 veículos no localStorage)
// ============================================================================

export function loadComparisons(): SavedComparisonItem[] {
  const raw = safeGetItem(STORAGE_KEYS.COMPARISONS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_COMPARISON_ITEMS) as SavedComparisonItem[];
  } catch {
    return [];
  }
}

export interface SaveComparisonResult {
  added: boolean;
  reason?: 'duplicate' | 'limit' | 'storage_error';
  items: SavedComparisonItem[];
}

export function saveComparison(item: SavedComparisonItem): SaveComparisonResult {
  const current = loadComparisons();

  if (current.some((existing) => existing.id === item.id)) {
    return { added: false, reason: 'duplicate', items: current };
  }

  if (current.length >= MAX_COMPARISON_ITEMS) {
    return { added: false, reason: 'limit', items: current };
  }

  const next = [...current, item];
  const saved = safeSetItem(STORAGE_KEYS.COMPARISONS, JSON.stringify(next));
  if (!saved) {
    return { added: false, reason: 'storage_error', items: current };
  }

  return { added: true, items: next };
}

export function updateComparisonDossier(
  evaluationId: string,
  dossier: DossierResponse,
): SavedComparisonItem[] {
  const current = loadComparisons();
  let changed = false;
  const next = current.map((item) => {
    if (item.id !== evaluationId) return item;
    changed = true;
    return { ...item, dossier };
  });
  if (changed) {
    safeSetItem(STORAGE_KEYS.COMPARISONS, JSON.stringify(next));
  }
  return next;
}

export function removeComparison(evaluationId: string): SavedComparisonItem[] {
  const current = loadComparisons();
  const next = current.filter((item) => item.id !== evaluationId);
  safeSetItem(STORAGE_KEYS.COMPARISONS, JSON.stringify(next));
  return next;
}

export function isInComparison(evaluationId: string, items?: SavedComparisonItem[]): boolean {
  const list = items ?? loadComparisons();
  return list.some((item) => item.id === evaluationId);
}

export function clearComparisons(): void {
  safeRemoveItem(STORAGE_KEYS.COMPARISONS);
}

// ============================================================================
// Última Avaliação
// ============================================================================

export interface StoredEvaluationRecord {
  evaluation: EvaluationResponse;
  inputSnapshot: SavedComparisonItem['inputSnapshot'];
  savedAt: string;
}

export function saveLastEvaluation(record: StoredEvaluationRecord): void {
  safeSetItem(STORAGE_KEYS.LAST_EVALUATION, JSON.stringify(record));
}

export function loadLastEvaluation(): StoredEvaluationRecord | null {
  const raw = safeGetItem(STORAGE_KEYS.LAST_EVALUATION);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredEvaluationRecord;
    if (!parsed?.evaluation?.evaluation_id) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ============================================================================
// Checklist Presencial (por veículo)
// ============================================================================

export function getChecklistKey(evaluationId: string): string {
  return `${STORAGE_KEYS.CHECKLIST_PREFIX}${evaluationId}`;
}

export function loadChecklistProgress(evaluationId: string): ChecklistProgress {
  const raw = safeGetItem(getChecklistKey(evaluationId));
  if (!raw) {
    return { checkedIds: [], updatedAt: '' };
  }
  try {
    const parsed = JSON.parse(raw) as ChecklistProgress;
    if (!Array.isArray(parsed.checkedIds)) {
      return { checkedIds: [], updatedAt: '' };
    }
    return parsed;
  } catch {
    return { checkedIds: [], updatedAt: '' };
  }
}

export function saveChecklistProgress(evaluationId: string, checkedIds: string[]): ChecklistProgress {
  const uniqueIds = Array.from(new Set(checkedIds));
  const payload: ChecklistProgress = {
    checkedIds: uniqueIds,
    updatedAt: new Date().toISOString(),
  };
  safeSetItem(getChecklistKey(evaluationId), JSON.stringify(payload));
  return payload;
}

export function toggleChecklistItem(evaluationId: string, itemId: string): ChecklistProgress {
  const current = loadChecklistProgress(evaluationId);
  const exists = current.checkedIds.includes(itemId);
  const nextIds = exists
    ? current.checkedIds.filter((id) => id !== itemId)
    : [...current.checkedIds, itemId];
  return saveChecklistProgress(evaluationId, nextIds);
}

export function clearChecklistProgress(evaluationId: string): ChecklistProgress {
  safeRemoveItem(getChecklistKey(evaluationId));
  return { checkedIds: [], updatedAt: '' };
}

// ============================================================================
// Rascunho do Formulário (sessionStorage)
// ============================================================================

export function loadFormDraft(): VehicleFormDraft {
  const initial = createInitialFormDraft();
  try {
    const raw = window.sessionStorage.getItem(FORM_DRAFT_STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<VehicleFormDraft>;
    return {
      ...initial,
      ...parsed,
      vehicleType: parsed.vehicleType === 'motorcycles' ? 'motorcycles' : 'cars',
      inspectionFlags: Array.isArray(parsed.inspectionFlags) ? parsed.inspectionFlags : [],
    };
  } catch {
    return initial;
  }
}

export function saveFormDraft(draft: VehicleFormDraft): void {
  try {
    window.sessionStorage.setItem(FORM_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignora falhas de acesso ao sessionStorage em ambientes restritos
  }
}

export function clearFormDraft(): void {
  try {
    window.sessionStorage.removeItem(FORM_DRAFT_STORAGE_KEY);
  } catch {
    // Ignora falhas de acesso ao sessionStorage
  }
}

// ============================================================================
// Meus Orçamentos (até 20 veículos no localStorage + Backup JSON seguro)
// ============================================================================

export function loadSavedBudgets(): SavedBudget[] {
  const raw = safeGetItem(SAVED_BUDGETS_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SAVED_BUDGETS) as SavedBudget[];
  } catch {
    return [];
  }
}

export interface SaveBudgetResult {
  saved: boolean;
  updated?: boolean;
  reason?: 'limit' | 'storage_error';
  items: SavedBudget[];
}

export function saveBudget(budget: SavedBudget): SaveBudgetResult {
  const current = loadSavedBudgets();
  const cleanBudget: SavedBudget = {
    ...budget,
    nickname: sanitizeNickname(budget.nickname),
  };

  const existingIndex = current.findIndex((item) => item.id === cleanBudget.id);
  if (existingIndex >= 0) {
    const next = [...current];
    next[existingIndex] = {
      ...next[existingIndex],
      ...cleanBudget,
      dossier: cleanBudget.dossier ?? next[existingIndex].dossier,
    };
    const ok = safeSetItem(SAVED_BUDGETS_STORAGE_KEY, JSON.stringify(next));
    if (!ok) return { saved: false, reason: 'storage_error', items: current };
    return { saved: true, updated: true, items: next };
  }

  if (current.length >= MAX_SAVED_BUDGETS) {
    return { saved: false, reason: 'limit', items: current };
  }

  const next = [cleanBudget, ...current];
  const ok = safeSetItem(SAVED_BUDGETS_STORAGE_KEY, JSON.stringify(next));
  if (!ok) return { saved: false, reason: 'storage_error', items: current };
  return { saved: true, updated: false, items: next };
}

export function isInSavedBudgets(evaluationId: string, items?: SavedBudget[]): boolean {
  const list = items ?? loadSavedBudgets();
  return list.some((item) => item.id === evaluationId);
}

export function updateBudgetNickname(evaluationId: string, nickname: string): SavedBudget[] {
  const clean = sanitizeNickname(nickname);
  const current = loadSavedBudgets();
  const next = current.map((item) =>
    item.id === evaluationId ? { ...item, nickname: clean } : item,
  );
  safeSetItem(SAVED_BUDGETS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function updateBudgetDossier(
  evaluationId: string,
  dossier: DossierResponse,
): SavedBudget[] {
  const current = loadSavedBudgets();
  let changed = false;
  const next = current.map((item) => {
    if (item.id !== evaluationId) return item;
    changed = true;
    return { ...item, dossier };
  });
  if (changed) {
    safeSetItem(SAVED_BUDGETS_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

export function removeSavedBudget(evaluationId: string): SavedBudget[] {
  const current = loadSavedBudgets();
  const next = current.filter((item) => item.id !== evaluationId);
  safeSetItem(SAVED_BUDGETS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function serializeBudgetsBackup(budgets: SavedBudget[]): string {
  const payload: BudgetsBackupPayload = {
    version: 1,
    app: 'AutoJusto',
    exportedAt: new Date().toISOString(),
    budgets: budgets.slice(0, MAX_SAVED_BUDGETS),
  };
  return JSON.stringify(payload, null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeDossier(raw: unknown): DossierResponse | null {
  if (!isPlainObject(raw)) return null;
  const status = raw.status === 'ready' || raw.status === 'unavailable' ? raw.status : null;
  if (!status) return null;

  if (status === 'unavailable' || !isPlainObject(raw.dossier)) {
    return {
      status: 'unavailable',
      cached: Boolean(raw.cached),
      cached_until: typeof raw.cached_until === 'string' ? raw.cached_until : null,
      model_used: typeof raw.model_used === 'string' ? raw.model_used : null,
      disclaimer:
        typeof raw.disclaimer === 'string'
          ? raw.disclaimer
          : 'Dossiê por IA indisponível neste registro.',
      dossier: null,
    };
  }

  const content = raw.dossier;
  const rawChronic = Array.isArray(content.chronic_issues) ? content.chronic_issues : [];
  const chronicIssues = rawChronic
    .filter((item): item is Record<string, unknown> => isPlainObject(item))
    .map((item) => {
      const severity: ChronicSeverity =
        item.severity === 'alta' || item.severity === 'media' || item.severity === 'baixa'
          ? item.severity
          : 'media';
      const videoUrl =
        typeof item.video_search_url === 'string' && isSafeVisualReferenceUrl(item.video_search_url)
          ? item.video_search_url
          : null;
      const imageUrl =
        typeof item.image_search_url === 'string' && isSafeVisualReferenceUrl(item.image_search_url)
          ? item.image_search_url
          : null;

      return {
        component: typeof item.component === 'string' ? item.component.slice(0, 180) : 'Item técnico',
        severity,
        what_to_check:
          typeof item.what_to_check === 'string' ? item.what_to_check.slice(0, 600) : '',
        visual_search_query:
          typeof item.visual_search_query === 'string'
            ? item.visual_search_query.slice(0, 180)
            : null,
        video_search_url: videoUrl,
        image_search_url: imageUrl,
      };
    });

  return {
    status: 'ready',
    cached: Boolean(raw.cached),
    cached_until: typeof raw.cached_until === 'string' ? raw.cached_until : null,
    model_used: typeof raw.model_used === 'string' ? raw.model_used.slice(0, 80) : null,
    disclaimer:
      typeof raw.disclaimer === 'string'
        ? raw.disclaimer.slice(0, 400)
        : 'Conteúdo gerado por Inteligência Artificial como apoio informativo.',
    dossier: {
      executive_summary:
        typeof content.executive_summary === 'string' ? content.executive_summary : '',
      market_history: typeof content.market_history === 'string' ? content.market_history : '',
      pros: Array.isArray(content.pros)
        ? content.pros.filter((p): p is string => typeof p === 'string')
        : [],
      cons: Array.isArray(content.cons)
        ? content.cons.filter((c): c is string => typeof c === 'string')
        : [],
      chronic_issues: chronicIssues,
      negotiation_tips: Array.isArray(content.negotiation_tips)
        ? content.negotiation_tips.filter((t): t is string => typeof t === 'string')
        : [],
    },
  };
}

function sanitizeBudgetEntry(raw: unknown): SavedBudget | null {
  if (!isPlainObject(raw)) return null;
  if (!isPlainObject(raw.evaluation)) return null;

  const evalObj = raw.evaluation;
  if (!isPlainObject(evalObj.vehicle) || !isPlainObject(evalObj.fair_price)) return null;
  if (!isPlainObject(evalObj.fipe) || !isPlainObject(evalObj.initial_costs)) return null;

  const vehicle = evalObj.vehicle;
  const fairPrice = evalObj.fair_price;
  const fipe = evalObj.fipe;
  const initialCosts = evalObj.initial_costs;

  if (
    typeof evalObj.evaluation_id !== 'string' ||
    !evalObj.evaluation_id.trim() ||
    typeof vehicle.brand !== 'string' ||
    typeof vehicle.model !== 'string' ||
    !isFiniteNumber(vehicle.model_year) ||
    !isFiniteNumber(fipe.price_brl) ||
    !isFiniteNumber(fairPrice.min_brl) ||
    !isFiniteNumber(fairPrice.ideal_brl) ||
    !isFiniteNumber(fairPrice.max_brl) ||
    !isFiniteNumber(initialCosts.total_estimated_brl)
  ) {
    return null;
  }

  const rawVehicleType = vehicle.vehicle_type;
  if (
    rawVehicleType !== undefined &&
    rawVehicleType !== 'cars' &&
    rawVehicleType !== 'motorcycles'
  ) {
    return null;
  }
  const vehicleType: VehicleType = rawVehicleType === 'motorcycles' ? 'motorcycles' : 'cars';

  const rawLinks = Array.isArray(evalObj.market_links) ? evalObj.market_links : [];
  const safeLinks = rawLinks
    .filter(
      (link): link is { portal: string; url: string } =>
        isPlainObject(link) &&
        typeof link.portal === 'string' &&
        typeof link.url === 'string' &&
        isSafeMarketUrl(link.url),
    )
    .map((link) => ({ portal: link.portal.slice(0, 60), url: link.url }));

  const rawSnapshot = isPlainObject(raw.inputSnapshot) ? raw.inputSnapshot : {};
  const snapshotUf: UF =
    typeof rawSnapshot.uf === 'string' && VALID_UF_SET.has(rawSnapshot.uf)
      ? (rawSnapshot.uf as UF)
      : typeof initialCosts.uf === 'string' && VALID_UF_SET.has(initialCosts.uf)
        ? (initialCosts.uf as UF)
        : 'SP';

  const cleanEvaluation: EvaluationResponse = {
    ...(evalObj as unknown as EvaluationResponse),
    vehicle: {
      ...(vehicle as unknown as EvaluationResponse['vehicle']),
      vehicle_type: vehicleType,
    },
    waterfall: Array.isArray(evalObj.waterfall)
      ? (evalObj.waterfall as EvaluationResponse['waterfall'])
      : [],
    risk_alerts: Array.isArray(evalObj.risk_alerts)
      ? (evalObj.risk_alerts as EvaluationResponse['risk_alerts'])
      : [],
    market_links: safeLinks,
  };

  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : evalObj.evaluation_id;

  return {
    id,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    nickname: typeof raw.nickname === 'string' ? sanitizeNickname(raw.nickname) : '',
    evaluation: cleanEvaluation,
    dossier: sanitizeDossier(raw.dossier),
    inputSnapshot: {
      vehicle_type: vehicleType,
      mileage_km: isFiniteNumber(rawSnapshot.mileage_km) ? rawSnapshot.mileage_km : 0,
      uf: snapshotUf,
      condition:
        rawSnapshot.condition === 'excelente' ||
        rawSnapshot.condition === 'bom' ||
        rawSnapshot.condition === 'regular' ||
        rawSnapshot.condition === 'precisa_reparos'
          ? rawSnapshot.condition
          : 'bom',
      asking_price_brl: isFiniteNumber(rawSnapshot.asking_price_brl)
        ? rawSnapshot.asking_price_brl
        : cleanEvaluation.opportunity?.asking_price_brl ?? null,
      inspection_status:
        rawSnapshot.inspection_status === 'nao_feito' ||
        rawSnapshot.inspection_status === 'aprovado' ||
        rawSnapshot.inspection_status === 'aprovado_com_apontamentos' ||
        rawSnapshot.inspection_status === 'reprovado'
          ? rawSnapshot.inspection_status
          : 'nao_feito',
      inspection_flags: Array.isArray(rawSnapshot.inspection_flags)
        ? (rawSnapshot.inspection_flags as SavedComparisonItem['inputSnapshot']['inspection_flags'])
        : [],
    },
  };
}

export type ParseBackupResult =
  | { ok: true; budgets: SavedBudget[]; ignoredCount: number }
  | { ok: false; error: string };

export function parseBudgetsBackup(rawText: string): ParseBackupResult {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: 'O arquivo selecionado está vazio.' };
  }

  const byteSize = new TextEncoder().encode(rawText).length;
  if (byteSize > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: 'O arquivo de backup ultrapassa o limite de segurança de 1 MB.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'O arquivo não é um JSON válido. Escolha um backup gerado pelo AutoJusto.',
    };
  }

  if (!isPlainObject(parsed) || !Array.isArray(parsed.budgets)) {
    return {
      ok: false,
      error: 'Formato de backup inválido: lista de orçamentos não encontrada.',
    };
  }

  const seenIds = new Set<string>();
  const validBudgets: SavedBudget[] = [];
  let ignoredCount = 0;

  for (const rawItem of parsed.budgets) {
    const sanitized = sanitizeBudgetEntry(rawItem);
    if (!sanitized || seenIds.has(sanitized.id)) {
      ignoredCount += 1;
      continue;
    }
    seenIds.add(sanitized.id);
    validBudgets.push(sanitized);
    if (validBudgets.length >= MAX_SAVED_BUDGETS) {
      break;
    }
  }

  if (validBudgets.length === 0) {
    return {
      ok: false,
      error: 'Nenhum orçamento válido foi encontrado nesse arquivo de backup.',
    };
  }

  return { ok: true, budgets: validBudgets, ignoredCount };
}

export interface MergeImportedBudgetsResult {
  items: SavedBudget[];
  addedCount: number;
  skippedDuplicates: number;
  truncatedByLimit: number;
}

export function mergeImportedBudgets(imported: SavedBudget[]): MergeImportedBudgetsResult {
  const existing = loadSavedBudgets();
  const existingIds = new Set(existing.map((b) => b.id));

  const next = [...existing];
  let addedCount = 0;
  let skippedDuplicates = 0;
  let truncatedByLimit = 0;

  for (const item of imported) {
    if (existingIds.has(item.id)) {
      skippedDuplicates += 1;
      continue;
    }
    if (next.length >= MAX_SAVED_BUDGETS) {
      truncatedByLimit += 1;
      continue;
    }
    existingIds.add(item.id);
    next.push(item);
    addedCount += 1;
  }

  safeSetItem(SAVED_BUDGETS_STORAGE_KEY, JSON.stringify(next));
  return { items: next, addedCount, skippedDuplicates, truncatedByLimit };
}
