export const BRAZILIAN_UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

export type UF = (typeof BRAZILIAN_UFS)[number];

export type VehicleType = 'cars' | 'motorcycles';

export type VehicleCondition = 'excelente' | 'bom' | 'regular' | 'precisa_reparos';

export type InspectionStatus =
  | 'nao_feito'
  | 'aprovado'
  | 'aprovado_com_apontamentos'
  | 'reprovado';

export type InspectionFlag =
  | 'leilao'
  | 'sinistro'
  | 'estrutural'
  | 'retoque_pintura'
  | 'motor_cambio_obs'
  | 'adulteracao_km';

export type OpportunityVerdict =
  | 'suspeito_muito_abaixo'
  | 'excelente_oportunidade'
  | 'preco_justo'
  | 'acima_do_mercado'
  | 'caro';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export type ChronicSeverity = 'alta' | 'media' | 'baixa';

export type InsuranceRiskLevel = 'baixo' | 'medio' | 'alto';

export type AppView = 'input' | 'result' | 'checklist' | 'comparator' | 'budgets' | 'guide';

export interface HealthResponse {
  status: string;
  version: string;
  database: string;
  ai_enabled: boolean;
}

export interface FipeItem {
  code: string;
  name: string;
}

export interface FipeListResponse {
  source: string;
  cached: boolean;
  stale: boolean;
  items: FipeItem[];
}

export interface FipeVehicleInfo {
  vehicle_type?: VehicleType;
  fipe_code: string;
  brand: string;
  model: string;
  model_year: number;
  fuel: string;
  reference_month: string;
}

export interface FipeHistoryPoint {
  month: string;
  price_brl: number;
}

export interface FipePriceResponse {
  source: string;
  cached: boolean;
  stale: boolean;
  vehicle: FipeVehicleInfo;
  price_brl: number;
  history: FipeHistoryPoint[];
  trend_percent: number | null;
}

export interface VehicleHistoryInput {
  single_owner: boolean;
  dealership_service: boolean;
  has_manual_spare_key: boolean;
}

export interface VehicleInspectionInput {
  status: InspectionStatus;
  flags: InspectionFlag[];
}

export interface EvaluationRequest {
  vehicle_type: VehicleType;
  brand_code: string;
  model_code: string;
  year_code: string;
  asking_price_brl: number | null;
  mileage_km: number;
  uf: UF;
  condition: VehicleCondition;
  history: VehicleHistoryInput;
  inspection: VehicleInspectionInput;
}

export interface FairPriceRange {
  min_brl: number;
  ideal_brl: number;
  max_brl: number;
  engine_version: string;
}

export interface OpportunityAnalysis {
  asking_price_brl: number;
  delta_vs_ideal_brl: number;
  delta_vs_ideal_percent: number;
  verdict: OpportunityVerdict;
  label: string;
  summary: string;
}

export interface WaterfallItem {
  code: string;
  label: string;
  category: string;
  impact_percent: number;
  impact_brl: number;
  explanation: string;
}

export interface RiskAlert {
  severity: AlertSeverity;
  code: string;
  title: string;
  message: string;
}

export interface InitialCosts {
  uf: UF;
  ipva_rate_percent: number;
  estimated_ipva_brl: number;
  transfer_fee_brl: number;
  preventive_reserve_brl: number;
  total_estimated_brl: number;
  disclaimer: string;
}

export interface MarketLink {
  portal: string;
  url: string;
}

export interface EvaluationResponse {
  evaluation_id: string;
  vehicle: FipeVehicleInfo;
  fipe: {
    price_brl: number;
    source: string;
    cached: boolean;
    stale: boolean;
    history: FipeHistoryPoint[];
    trend_percent: number | null;
  };
  fair_price: FairPriceRange;
  opportunity: OpportunityAnalysis | null;
  waterfall: WaterfallItem[];
  risk_alerts: RiskAlert[];
  initial_costs: InitialCosts;
  market_links: MarketLink[];
}

export interface DossierRequest {
  vehicle_type: VehicleType;
  fipe_code: string;
  brand: string;
  model: string;
  model_year: number;
  fuel: string;
}

export interface ChronicIssue {
  component: string;
  severity: ChronicSeverity;
  what_to_check: string;
  visual_search_query?: string | null;
  video_search_url?: string | null;
  image_search_url?: string | null;
}

export interface QuickSpecs {
  engine: string;
  transmission: string;
  fuel_consumption: string;
  capacity_label: string;
  capacity_value: string;
}

export interface InsuranceProfile {
  risk_level: InsuranceRiskLevel;
  summary: string;
}

export interface DossierContent {
  executive_summary: string;
  market_history: string;
  pros: string[];
  cons: string[];
  chronic_issues: ChronicIssue[];
  negotiation_tips: string[];
  quick_specs?: QuickSpecs | null;
  insurance_profile?: InsuranceProfile | null;
}

export interface DossierResponse {
  status: 'ready' | 'unavailable';
  cached: boolean;
  cached_until: string | null;
  model_used: string | null;
  disclaimer: string;
  dossier: DossierContent | null;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    request_id?: string;
  };
}

export interface SavedComparisonItem {
  id: string;
  savedAt: string;
  inputSnapshot: {
    vehicle_type?: VehicleType;
    brand_code?: string;
    model_code?: string;
    year_code?: string;
    history?: VehicleHistoryInput;
    mileage_km: number;
    uf: UF;
    condition: VehicleCondition;
    asking_price_brl: number | null;
    inspection_status: InspectionStatus;
    inspection_flags: InspectionFlag[];
  };
  evaluation: EvaluationResponse;
  dossier?: DossierResponse | null;
}

export interface ChecklistProgress {
  checkedIds: string[];
  updatedAt: string;
}
