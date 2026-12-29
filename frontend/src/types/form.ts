import type {
  InspectionFlag,
  InspectionStatus,
  UF,
  VehicleCondition,
  VehicleType,
} from './api';
import type { ParsedAdResult } from '../utils/adParser';

export type VehicleInputMode = 'fipe' | 'paste';

export interface VehicleFormDraft {
  vehicleType: VehicleType;
  inputMode: VehicleInputMode;
  brandCode: string;
  modelCode: string;
  yearCode: string;
  mileageInput: string;
  uf: UF;
  askingPriceInput: string;
  condition: VehicleCondition;
  singleOwner: boolean;
  revisionsUpToDate: boolean;
  manualAndSpareKey: boolean;
  inspectionStatus: InspectionStatus;
  inspectionFlags: InspectionFlag[];
  adText: string;
  adExtraction: ParsedAdResult | null;
}

export function createInitialFormDraft(
  vehicleType: VehicleType = 'cars',
  defaultUf: UF = 'SP',
): VehicleFormDraft {
  return {
    vehicleType,
    inputMode: 'fipe',
    brandCode: '',
    modelCode: '',
    yearCode: '',
    mileageInput: '',
    uf: defaultUf,
    askingPriceInput: '',
    condition: 'bom',
    singleOwner: false,
    revisionsUpToDate: false,
    manualAndSpareKey: true,
    inspectionStatus: 'nao_feito',
    inspectionFlags: [],
    adText: '',
    adExtraction: null,
  };
}

export function hasFormDraftData(draft: VehicleFormDraft): boolean {
  const initial = createInitialFormDraft(draft.vehicleType);
  return (
    draft.brandCode !== initial.brandCode ||
    draft.modelCode !== initial.modelCode ||
    draft.yearCode !== initial.yearCode ||
    draft.mileageInput.trim() !== initial.mileageInput ||
    draft.askingPriceInput.trim() !== initial.askingPriceInput ||
    draft.uf !== initial.uf ||
    draft.condition !== initial.condition ||
    draft.singleOwner !== initial.singleOwner ||
    draft.revisionsUpToDate !== initial.revisionsUpToDate ||
    draft.manualAndSpareKey !== initial.manualAndSpareKey ||
    draft.inspectionStatus !== initial.inspectionStatus ||
    draft.inspectionFlags.length > 0 ||
    draft.adText.trim() !== '' ||
    draft.adExtraction !== null
  );
}
