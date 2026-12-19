/**
 * Core domain types for GEOSIM simulation engine.
 * Pure TypeScript — no DOM, WebGL, or Node-only imports.
 */

export type CommodityId =
  | 'crude'
  | 'lng'
  | 'grain'
  | 'natural_gas'
  | 'fertilizer'
  | 'semiconductors';

export type GeopoliticalState =
  | 'PEACE'
  | 'TRADE_FRICTION'
  | 'SANCTIONS_EMBARGO'
  | 'MOBILIZATION_DETERRENCE'
  | 'BLOCKADE_STANDOFF'
  | 'LIMITED_CONFLICT'
  | 'ALLIANCE_WAR'
  | 'CEASEFIRE'
  | 'RECONSTRUCTION';

export type DiplomaticMessageType =
  | 'TRADE_PROPOSAL'
  | 'SANCTION_NOTICE'
  | 'DIPLOMATIC_PROPOSAL'
  | 'ESCORT_REQUEST'
  | 'SECURITY_WARNING'
  | 'ULTIMATUM'
  | 'CEASEFIRE_PROPOSAL'
  | 'TREATY_OFFER';

export interface DiplomaticMessage {
  id: string;
  tick: number;
  from: string;
  to: string;
  type: DiplomaticMessageType;
  payload: string;
  priority: 'low' | 'normal' | 'high' | 'critical';
  status: 'sent' | 'accepted' | 'rejected' | 'expired';
}

export type EnvironmentalEventType =
  | 'drought'
  | 'flooding'
  | 'extreme_weather'
  | 'water_shortage'
  | 'infrastructure_disruption';

export interface EnvironmentalEvent {
  id: string;
  type: EnvironmentalEventType;
  targetId: string; // iso3 or chokepointId
  startTick: number;
  durationTicks: number;
  severity: number; // 0..1
  description: string;
  active: boolean;
  isManualIntervention?: boolean;
}

export interface ManualIntervention {
  id: string;
  tick: number;
  type: 'chokepoint_status' | 'environmental_shock' | 'sanction' | 'demand_surge' | 'trade_disruption';
  targetId: string;
  value: string | number;
  description: string;
}

export type ArchetypeId =
  | 'HegemonSeeking'
  | 'Revisionist'
  | 'StatusQuoDefender'
  | 'NeutralTrader'
  | 'Isolationist'
  | 'HawkishHostile'
  | 'Dove'
  | 'ExportPragmatist';

export type EscalationRung =
  | 0 // Peace / Normalcy
  | 1 // Rhetoric
  | 2 // Sanctions
  | 3 // Tariffs
  | 4 // Naval Harassment
  | 5 // Chokepoint Disruption
  | 6 // Limited Strikes
  | 7; // Open Conflict

export type ActionType =
  | 'hold'
  | 'rhetoric_escalate'
  | 'sanction'
  | 'lift_sanction'
  | 'tariff_up'
  | 'tariff_down'
  | 'sign_fta'
  | 'embargo'
  | 'reroute_trade'
  | 'build_stockpile'
  | 'release_stockpile'
  | 'rearm'
  | 'mediate'
  | 'disrupt_chokepoint'
  | 'deploy_assets'
  | 'strike'
  | 'ceasefire';

export type ChokepointStatus = 'open' | 'harassed' | 'restricted' | 'closed';

export interface ChokepointControl {
  chokepointId: string;
  controlStrength: number; // 0..1
}

export interface CounterCapabilities {
  strait: number; // 0..1
  canal: number;
  open_sea: number;
}

export interface CountryState {
  iso3: string;
  name: string;
  capital?: string;
  centroid: [number, number]; // [lon, lat]
  region: string;
  archetype: ArchetypeId;
  initialArchetype?: ArchetypeId;
  illustrative: boolean;

  // Economy
  gdpUsdBillions: number;
  baselineGdpUsdBillions?: number;
  gdpGrowthAnnual?: number; // decimal e.g. 0.025
  debtToGdp?: number; // decimal e.g. 0.85
  fxReservesUsdBillions?: number;
  tradeBalanceUsdBillions?: number; // weekly annualized or weekly flow net
  industrialCapacity?: number; // 0..1
  economicResilience?: number; // 0..1
  populationMillions: number;
  sectorShares: {
    agriculture: number;
    industry: number;
    services: number;
  };
  currencyPressure: number; // 0..1
  fiscalBuffer: number; // 0..1
  inflationRate: number; // annualized decimal, e.g. 0.03
  baselineInflationRate?: number;

  // Stockpiles in kt (metric kilotons)
  stockpiles: Record<CommodityId, number>;
  stockpileCapacity: Record<CommodityId, number>;
  daysOfCover: Record<CommodityId, number>;

  // Weekly production and baseline consumption in kt/week
  productionWeekly: Record<CommodityId, number>;
  baselineDemandWeekly: Record<CommodityId, number>;
  actualSupplyWeekly: Record<CommodityId, number>;
  unmetDemandWeekly: Record<CommodityId, number>;
  refiningCapacityWeekly: number; // kt/week

  // Food & industry exposure
  fertilizerDependence: number; // 0..1
  foodImportShare: number; // 0..1
  semiconductorDependence: number; // 0..1
  manufacturingExportShare: number; // 0..1

  // Domestic conditions
  unemploymentRate?: number; // 0..1
  foodAffordability?: number; // 0..1 (1 = very affordable)
  socialUnrest?: number; // 0..1
  govApproval?: number; // 0..100
  warExhaustion?: number; // 0..100

  // Military
  military: {
    air: number; // 0..100
    naval: number; // 0..100
    land: number; // 0..100
    readiness?: number; // 0..100
    mobilization?: number; // 0..1
    logisticsCapacity?: number; // 0..100
    defenseExpenditureUsdB?: number;
    counterCapability: CounterCapabilities;
  };

  // Stability 0..100 (100 = completely stable)
  stability: number;
  baselineStability?: number;

  // Diplomatic
  diplomaticInfluence?: number; // 0..100
  reputation?: number; // 0..100

  // Chokepoint controls
  controls: ChokepointControl[];

  // Trade stress & dependency
  tradeDependencyIndex: number; // 0..1
  chokepointExposure: number; // 0..1
  lastAction?: ActionRecord;
}

export interface DyadRelation {
  from: string;
  to: string;
  score: number; // -100..+100
  baseline: number; // -100..+100
  trust: number; // 0..1
  grievance: number; // 0..100
  singleIncidentGrievance: number; // decays slower
  repeatedGrievance: number; // decays faster
  rivalry: boolean;
  allianceStrength: number; // 0..1
  fta: boolean;
  sharedBorder: boolean;
  sharedLanguage: boolean;
  tariffRate: number; // 0..1 (e.g. 0.05 = 5%)
  sanctionLevel: number; // 0..1 (0 = none, 1 = full embargo)
  highestRung: EscalationRung;
  currentRung: EscalationRung;
  atWar: boolean;
  geopoliticalState?: GeopoliticalState;
}

export interface ChokepointState {
  id: string;
  name: string;
  type: 'strait' | 'canal' | 'open_sea';
  coordinates: [number, number]; // [lon, lat]
  status: ChokepointStatus;
  capacityFraction: number; // 0..1 (1 = full normal flow, 0 = closed)
  baseWeeklyCapacityKt: number;
  riskIndex: number; // 0..1
  warRiskPremiumAdd: number; // fraction added to cargo value
  controllerIso3: string | null;
  incidentCount: number;
}

export interface PipelineBypass {
  id: string;
  name: string;
  ownerIso3: string;
  bypassesChokepointId: string;
  originPort: string;
  destinationCoast: string;
  commodity: CommodityId;
  weeklyCapacityKt: number;
  utilizedWeeklyKt: number;
  tariffSurchargePerKt: number; // USD/t equivalent
  operational: boolean;
  outageRisk: number;
}

export interface ActionRecord {
  tick: number;
  actor: string;
  target: string | null;
  action: ActionType;
  utility: number;
  detail: string;
}

export interface CausalEvent {
  id: string;
  tick: number;
  category: 'shock' | 'chokepoint' | 'trade' | 'price' | 'stockpile' | 'diplomacy' | 'conflict' | 'environment';
  actor?: string;
  target?: string;
  commodity?: CommodityId;
  chokepointId?: string;
  summary: string;
  metrics: Record<string, number | string>;
  causedByIds: string[];
  isIntervention?: boolean;
}

export interface VesselAgent {
  id: string;
  name: string;
  ownerIso3: string;
  exporter: string;
  importer: string;
  commodity: CommodityId;
  cargoKt: number;
  capacityKt: number;
  currentCoords: [number, number];
  progress: number; // 0..1
  etaTicks: number;
  routeId: string;
  waypoints: Array<[number, number]>;
  chokepointsTraversed: string[];
  status: 'en_route' | 'rerouted' | 'delayed' | 'arrived';
  riskExposure: number;
}

export interface AircraftAgent {
  id: string;
  ownerIso3: string;
  type: 'cargo' | 'patrol' | 'transport';
  originIso3: string;
  targetCoords: [number, number];
  currentCoords: [number, number];
  progress: number;
  status: 'active' | 'returning';
}

export interface NavalTaskForceAgent {
  id: string;
  ownerIso3: string;
  chokepointId: string;
  mission: 'escort' | 'patrol' | 'blockade' | 'deterrence';
  strength: number;
  coordinates: [number, number];
  readiness: number;
}

export interface PortAuthorityAgent {
  id: string;
  name: string;
  countryIso3: string;
  coordinates: [number, number];
  congestionIndex: number; // 0..1
  capacityKtWeekly: number;
  throughputKtWeekly: number;
  status: 'normal' | 'congested' | 'disrupted';
}

export interface SimAgentsSnapshot {
  vessels: VesselAgent[];
  aircraft: AircraftAgent[];
  navalTaskForces: NavalTaskForceAgent[];
  ports: PortAuthorityAgent[];
}

export interface CommodityMarketState {
  id: CommodityId;
  unit: string;
  referencePriceUsdPerTon: number;
  currentPriceUsdPerTon: number;
  indexValue: number; // base = 100 or market unit (e.g. $/bbl for crude)
  indexLabel: string;
  totalSupplyKt: number;
  totalDemandKt: number;
  unmetDemandKt: number;
}

export interface BilateralFlow {
  exporter: string;
  importer: string;
  commodity: CommodityId;
  baselineKt: number;
  allocatedKt: number;
  contractKt: number;
  spotKt: number;
  leakageKt: number;
  viaIntermediary: string | null;
  routeId: string;
  bypassUsedId: string | null;
  landedCostUsdPerTon: number;
  freightUsdPerTon: number;
  insuranceUsdPerTon: number;
  chokepointsTraversed: string[];
  provenance: 'gravity_calibrated' | 'baci_proxy' | 'comtrade_proxy';
}

export interface ScenarioShock {
  tick: number;
  type: 'chokepoint_status' | 'sanction' | 'tariff' | 'supply_disruption' | 'environmental' | 'demand_surge';
  targetId: string; // chokepointId or "FROM->TO" or iso3 or commodity
  value: string | number;
  description: string;
}

export interface ScenarioConfig {
  id: string;
  name: string;
  description: string;
  seed: number | string;
  startDate: string; // ISO date e.g. "2026-01-05"
  enabledCountries: string[];
  initialRelationOverrides: Array<{
    from: string;
    to: string;
    score?: number;
    rivalry?: boolean;
    allianceStrength?: number;
    sanctionLevel?: number;
    tariffRate?: number;
    fta?: boolean;
  }>;
  chokepointStates: Record<
    string,
    {
      status: ChokepointStatus;
      capacityFraction?: number;
      riskIndex?: number;
    }
  >;
  tradePolicyOverrides: Array<{
    from: string;
    to: string;
    commodity?: CommodityId;
    sanctionLevel?: number;
    tariffRate?: number;
  }>;
  shockSchedule: ScenarioShock[];
}

export interface SimSnapshot {
  tick: number;
  date: string;
  scenarioId: string;
  globalTradeStress: number; // 0..100
  globalFreightIndex: number; // baseline = 100
  avgWarRiskPremiumPct: number;
  countries: Record<string, CountryState>;
  chokepoints: Record<string, ChokepointState>;
  bypasses: Record<string, PipelineBypass>;
  markets: Record<CommodityId, CommodityMarketState>;
  flows: BilateralFlow[];
  relations: DyadRelation[];
  recentEvents: CausalEvent[];
  messages?: DiplomaticMessage[];
  environmentalEvents?: EnvironmentalEvent[];
  interventions?: ManualIntervention[];
  agents?: SimAgentsSnapshot;
  solverNonConvergences: number;
}
