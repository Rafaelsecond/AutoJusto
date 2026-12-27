import type {
  DossierResponse,
  EvaluationResponse,
  SavedComparisonItem,
} from './api';

export interface SavedBudget {
  id: string;
  savedAt: string;
  nickname: string;
  evaluation: EvaluationResponse;
  dossier: DossierResponse | null;
  inputSnapshot: SavedComparisonItem['inputSnapshot'];
}

export interface BudgetsBackupPayload {
  version: 1;
  app: 'AutoJusto';
  exportedAt: string;
  budgets: SavedBudget[];
}

export interface ReportVehicleEntry {
  id: string;
  nickname?: string;
  evaluation: EvaluationResponse;
  dossier: DossierResponse | null;
  inputSnapshot: SavedComparisonItem['inputSnapshot'];
  checkedChecklistIds: string[];
}

export type PrintReportJob =
  | {
      mode: 'single';
      item: ReportVehicleEntry;
      issuedAt: string;
    }
  | {
      mode: 'comparison';
      items: ReportVehicleEntry[];
      issuedAt: string;
    };
