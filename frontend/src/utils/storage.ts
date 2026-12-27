import type { ChecklistProgress, EvaluationResponse, SavedComparisonItem } from '../types/api';
import { createInitialFormDraft, type VehicleFormDraft } from '../types/form';

export const MAX_COMPARISON_ITEMS = 4;

export const FORM_DRAFT_STORAGE_KEY = 'autojusto:form_draft:v1';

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
