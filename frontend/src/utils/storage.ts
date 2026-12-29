import type {
  ChecklistProgress,
  DossierResponse,
  EvaluationResponse,
  SavedComparisonItem,
  UF,
} from '../types/api';
import type { SavedBudget } from '../types/budget';
import { createInitialFormDraft, type VehicleFormDraft } from '../types/form';
import {
  MAX_BACKUP_BYTES,
  MAX_NICKNAME_LENGTH,
  MAX_SAVED_BUDGETS,
  parseBudgetsBackup,
  sanitizeNickname,
  serializeBudgetsBackup,
  type ParseBackupResult,
} from './backupSerializer';

export {
  MAX_BACKUP_BYTES,
  MAX_NICKNAME_LENGTH,
  MAX_SAVED_BUDGETS,
  parseBudgetsBackup,
  sanitizeNickname,
  serializeBudgetsBackup,
  type ParseBackupResult,
};

export const MAX_COMPARISON_ITEMS = 4;

export const FORM_DRAFT_STORAGE_KEY = 'autojusto:form_draft:v1';
export const SAVED_BUDGETS_STORAGE_KEY = 'autojusto:saved_budgets:v1';

const STORAGE_KEYS = {
  COMPARISONS: 'autojusto:v1:comparisons',
  LAST_EVALUATION: 'autojusto:v1:last-evaluation',
  CHECKLIST_PREFIX: 'autojusto:v1:checklist:',
} as const;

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

export function loadFormDraft(defaultUf: UF = 'SP'): VehicleFormDraft {
  const initial = createInitialFormDraft('cars', defaultUf);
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
// Meus Orçamentos (até 20 veículos no localStorage)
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
