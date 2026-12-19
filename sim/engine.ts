import { loadChokepointDataset, loadCountryDataset, loadRelationDataset, validateScenario } from '@data/loader';
import { buildCalibratedGravityPriors, type GravityPriorTable } from '@trade/gravity';
import { updateMarketsAndContagion } from '@trade/markets';
import { solveTradeAllocation } from '@trade/solver';
import { buildSimAgentsSnapshot } from './agents';
import { DEFAULT_SIM_CONFIG, type SimConfig } from './config';
import { chooseAndApplyCountryDecision } from './decisions';
import { classifyGeopoliticalState, createDiplomaticMessage } from './diplomacy';
import { stepEnvironmentalSystem } from './environment';
import { relationKey, stepRelations } from './relations';
import { SeededRNG } from './rng';
import type {
  BilateralFlow,
  CausalEvent,
  ChokepointState,
  ChokepointStatus,
  CommodityId,
  CommodityMarketState,
  CountryState,
  DiplomaticMessage,
  DyadRelation,
  EnvironmentalEvent,
  EnvironmentalEventType,
  ManualIntervention,
  PipelineBypass,
  ScenarioConfig,
  SimSnapshot,
} from './types';

export const ALL_COMMODITIES: readonly CommodityId[] = [
  'crude',
  'lng',
  'grain',
  'natural_gas',
  'fertilizer',
  'semiconductors',
];

function addWeeksToIsoDate(startDate: string, weeks: number): string {
  const base = new Date(`${startDate}T00:00:00Z`);
  const ms = base.getTime() + weeks * 7 * 24 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class SimulationEngine {
  public readonly config: SimConfig;
  public readonly scenario: ScenarioConfig;
  private rng: SeededRNG;

  private tickCount = 0;
  private countries: Record<string, CountryState> = {};
  private baselineGrainProduction: Record<string, number> = {};
  private baselineFertilizerProduction: Record<string, number> = {};
  private chokepoints: Record<string, ChokepointState> = {};
  private bypasses: Record<string, PipelineBypass> = {};
  private relations: Map<string, DyadRelation> = new Map();
  private markets!: Record<CommodityId, CommodityMarketState>;
  private gravityPriors!: GravityPriorTable;
  private lastFlows: BilateralFlow[] = [];
  private allEvents: CausalEvent[] = [];
  private messages: DiplomaticMessage[] = [];
  private environmentalEvents: EnvironmentalEvent[] = [];
  private interventions: ManualIntervention[] = [];
  private solverNonConvergences = 0;
  private globalFreightIndex = 100;
  private avgWarRiskPremiumPct = 0.25;
  private pendingStockpileReleases: Record<string, Partial<Record<CommodityId, number>>> = {};

  constructor(scenarioInput: ScenarioConfig, config: SimConfig = DEFAULT_SIM_CONFIG) {
    this.config = config;
    this.scenario = validateScenario(scenarioInput);
    this.rng = new SeededRNG(this.scenario.seed);
    this.initializeState();
  }

  private initializeState(): void {
    const countryData = loadCountryDataset();
    const cpData = loadChokepointDataset();
    const relData = loadRelationDataset();
    const enabledSet = new Set(this.scenario.enabledCountries);

    // 1. Countries (with derived defaults for extended 6 commodities & macro/domestic/military attributes)
    for (const rec of countryData.countries) {
      if (!enabledSet.has(rec.iso3)) continue;

      const gasProd = rec.productionWeekly.natural_gas ?? Math.round(rec.productionWeekly.lng * 1.45 + rec.productionWeekly.crude * 0.08);
      const gasDem = rec.baselineDemandWeekly.natural_gas ?? Math.round(rec.baselineDemandWeekly.lng * 1.3 + rec.gdpUsdBillions * 0.06);
      const fertProd = rec.productionWeekly.fertilizer ?? Math.round(gasProd * 0.045 + rec.sectorShares.industry * 45);
      const fertDem = rec.baselineDemandWeekly.fertilizer ?? Math.round(rec.baselineDemandWeekly.grain * 0.035 + rec.fertilizerDependence * 40);
      const semiProd = rec.productionWeekly.semiconductors ?? (rec.iso3 === 'KOR' ? 42 : rec.iso3 === 'JPN' ? 28 : rec.iso3 === 'USA' ? 26 : rec.iso3 === 'CHN' ? 24 : rec.iso3 === 'DEU' ? 12 : 4);
      const semiDem = rec.baselineDemandWeekly.semiconductors ?? Math.max(4, Math.round(rec.manufacturingExportShare * 28 + rec.gdpUsdBillions * 0.002));

      const productionWeekly: Record<CommodityId, number> = {
        crude: rec.productionWeekly.crude,
        lng: rec.productionWeekly.lng,
        grain: rec.productionWeekly.grain,
        natural_gas: gasProd,
        fertilizer: fertProd,
        semiconductors: semiProd,
      };
      const baselineDemandWeekly: Record<CommodityId, number> = {
        crude: rec.baselineDemandWeekly.crude,
        lng: rec.baselineDemandWeekly.lng,
        grain: rec.baselineDemandWeekly.grain,
        natural_gas: gasDem,
        fertilizer: fertDem,
        semiconductors: semiDem,
      };
      const stockpiles: Record<CommodityId, number> = {
        crude: rec.stockpiles.crude,
        lng: rec.stockpiles.lng,
        grain: rec.stockpiles.grain,
        natural_gas: rec.stockpiles.natural_gas ?? Math.max(200, Math.round(gasDem * 6)),
        fertilizer: rec.stockpiles.fertilizer ?? Math.max(100, Math.round(fertDem * 8)),
        semiconductors: rec.stockpiles.semiconductors ?? Math.max(20, Math.round(semiDem * 5)),
      };
      const stockpileCapacity: Record<CommodityId, number> = {
        crude: rec.stockpileCapacity.crude,
        lng: rec.stockpileCapacity.lng,
        grain: rec.stockpileCapacity.grain,
        natural_gas: rec.stockpileCapacity.natural_gas ?? Math.max(500, stockpiles.natural_gas * 2),
        fertilizer: rec.stockpileCapacity.fertilizer ?? Math.max(300, stockpiles.fertilizer * 2),
        semiconductors: rec.stockpileCapacity.semiconductors ?? Math.max(60, stockpiles.semiconductors * 2),
      };

      const daysOfCover: Record<CommodityId, number> = {
        crude: baselineDemandWeekly.crude > 0 ? (stockpiles.crude / baselineDemandWeekly.crude) * 7 : 999,
        lng: baselineDemandWeekly.lng > 0 ? (stockpiles.lng / baselineDemandWeekly.lng) * 7 : 999,
        grain: baselineDemandWeekly.grain > 0 ? (stockpiles.grain / baselineDemandWeekly.grain) * 7 : 999,
        natural_gas: baselineDemandWeekly.natural_gas > 0 ? (stockpiles.natural_gas / baselineDemandWeekly.natural_gas) * 7 : 999,
        fertilizer: baselineDemandWeekly.fertilizer > 0 ? (stockpiles.fertilizer / baselineDemandWeekly.fertilizer) * 7 : 999,
        semiconductors: baselineDemandWeekly.semiconductors > 0 ? (stockpiles.semiconductors / baselineDemandWeekly.semiconductors) * 7 : 999,
      };

      const milMean = (rec.military.air + rec.military.naval + rec.military.land) / 3;
      this.baselineGrainProduction[rec.iso3] = productionWeekly.grain;
      this.baselineFertilizerProduction[rec.iso3] = productionWeekly.fertilizer;

      this.countries[rec.iso3] = {
        iso3: rec.iso3,
        name: rec.name,
        capital: rec.capital,
        centroid: [...rec.centroid],
        region: rec.region,
        archetype: rec.archetype,
        initialArchetype: rec.archetype,
        illustrative: rec.illustrative,
        gdpUsdBillions: rec.gdpUsdBillions,
        baselineGdpUsdBillions: rec.gdpUsdBillions,
        gdpGrowthAnnual: rec.gdpGrowthAnnual ?? (rec.region === 'East Asia' ? 0.036 : rec.region === 'Middle East' ? 0.028 : 0.021),
        debtToGdp: rec.debtToGdp ?? (rec.iso3 === 'JPN' ? 2.55 : rec.iso3 === 'USA' ? 1.22 : rec.iso3 === 'CHN' ? 0.84 : 0.68),
        fxReservesUsdBillions: rec.fxReservesUsdBillions ?? Math.round(rec.gdpUsdBillions * rec.fiscalBuffer * 0.12),
        tradeBalanceUsdBillions: 0,
        industrialCapacity: 1.0,
        economicResilience: clamp(rec.fiscalBuffer * 0.6 + (1 - rec.currencyPressure) * 0.4, 0.15, 0.98),
        populationMillions: rec.populationMillions,
        sectorShares: { ...rec.sectorShares },
        currencyPressure: rec.currencyPressure,
        fiscalBuffer: rec.fiscalBuffer,
        inflationRate: rec.inflationRate,
        baselineInflationRate: rec.inflationRate,
        stockpiles,
        stockpileCapacity,
        daysOfCover,
        productionWeekly,
        baselineDemandWeekly,
        actualSupplyWeekly: { ...baselineDemandWeekly },
        unmetDemandWeekly: { crude: 0, lng: 0, grain: 0, natural_gas: 0, fertilizer: 0, semiconductors: 0 },
        refiningCapacityWeekly: rec.refiningCapacityWeekly,
        fertilizerDependence: rec.fertilizerDependence,
        foodImportShare: rec.foodImportShare,
        semiconductorDependence: rec.semiconductorDependence,
        manufacturingExportShare: rec.manufacturingExportShare,
        unemploymentRate: rec.unemploymentRate ?? clamp(0.04 + (100 - rec.stability) * 0.0018, 0.02, 0.25),
        foodAffordability: clamp(1 - rec.foodImportShare * 0.35 - rec.inflationRate * 0.6, 0.2, 0.98),
        socialUnrest: clamp((100 - rec.stability) / 140, 0.02, 0.9),
        govApproval: clamp(rec.stability * 0.78 + 8, 15, 92),
        warExhaustion: 0,
        military: {
          air: rec.military.air,
          naval: rec.military.naval,
          land: rec.military.land,
          readiness: Math.round(clamp(62 + milMean * 0.32, 35, 98)),
          mobilization: 0.15,
          logisticsCapacity: Math.round(clamp(40 + milMean * 0.55, 25, 98)),
          defenseExpenditureUsdB: rec.defenseExpenditureUsdB ?? Math.round(rec.gdpUsdBillions * (0.015 + milMean * 0.00025) * 10) / 10,
          counterCapability: { ...rec.military.counterCapability },
        },
        stability: rec.stability,
        baselineStability: rec.stability,
        diplomaticInfluence: Math.round(clamp(20 + Math.log10(rec.gdpUsdBillions + 10) * 18 + milMean * 0.2, 15, 98)),
        reputation: 70,
        controls: rec.controls.map((c) => ({ ...c })),
        tradeDependencyIndex: 0,
        chokepointExposure: 0,
      };
    }

    // 2. Chokepoints & Bypasses
    for (const cp of cpData.chokepoints) {
      const override = this.scenario.chokepointStates[cp.id];
      const status: ChokepointStatus = override?.status ?? 'open';
      const defaultFrac =
        status === 'closed' ? 0 : status === 'restricted' ? 0.35 : status === 'harassed' ? 0.7 : 1;
      const defaultRisk =
        status === 'closed' ? 0.95 : status === 'restricted' ? 0.65 : status === 'harassed' ? 0.35 : 0.03;

      this.chokepoints[cp.id] = {
        id: cp.id,
        name: cp.name,
        type: cp.type,
        coordinates: [...cp.coordinates],
        status,
        capacityFraction: override?.capacityFraction ?? defaultFrac,
        baseWeeklyCapacityKt: cp.baseWeeklyCapacityKt,
        riskIndex: override?.riskIndex ?? defaultRisk,
        warRiskPremiumAdd: status === 'open' ? 0 : (override?.riskIndex ?? defaultRisk) * 0.04,
        controllerIso3: cp.controllerIso3,
        incidentCount: 0,
      };
    }

    for (const bp of cpData.bypasses) {
      this.bypasses[bp.id] = {
        ...bp,
        utilizedWeeklyKt: 0,
      };
    }

    // 3. Relations matrix
    const isos = Object.keys(this.countries).sort();
    const rawCountryByIso = new Map(countryData.countries.map((c) => [c.iso3, c]));
    const seedLookup = new Map(relData.relations.map((r) => [relationKey(r.from, r.to), r]));

    for (const from of isos) {
      for (const to of isos) {
        if (from === to) continue;
        const key = relationKey(from, to);
        const seed = seedLookup.get(key);
        const cFrom = rawCountryByIso.get(from)!;
        const cTo = rawCountryByIso.get(to)!;
        const sharedBorder = cFrom.borders.includes(to);
        const sharedLanguage = cFrom.languages.some((l) => cTo.languages.includes(l));

        const baseScore = seed?.baseline ?? 10;
        const rel: DyadRelation = {
          from,
          to,
          score: baseScore,
          baseline: baseScore,
          trust: clamp((baseScore + 100) / 200, 0.05, 0.95),
          grievance: baseScore < -20 ? Math.abs(baseScore) * 0.4 : 0,
          singleIncidentGrievance: 0,
          repeatedGrievance: baseScore < -20 ? Math.abs(baseScore) * 0.4 : 0,
          rivalry: seed?.rivalry ?? false,
          allianceStrength: seed?.allianceStrength ?? 0,
          fta: seed?.fta ?? false,
          sharedBorder,
          sharedLanguage,
          tariffRate: seed?.tariffRate ?? 0.05,
          sanctionLevel: seed?.sanctionLevel ?? 0,
          highestRung: (seed?.sanctionLevel ?? 0) > 0.3 ? 2 : 0,
          currentRung: (seed?.sanctionLevel ?? 0) > 0.3 ? 2 : 0,
          atWar: false,
        };
        rel.geopoliticalState = classifyGeopoliticalState(rel);
        this.relations.set(key, rel);
      }
    }

    for (const ov of this.scenario.initialRelationOverrides) {
      const rel = this.relations.get(relationKey(ov.from, ov.to));
      if (!rel) continue;
      if (ov.score !== undefined) {
        rel.score = ov.score;
        rel.baseline = ov.score;
      }
      if (ov.rivalry !== undefined) rel.rivalry = ov.rivalry;
      if (ov.allianceStrength !== undefined) rel.allianceStrength = ov.allianceStrength;
      if (ov.sanctionLevel !== undefined) rel.sanctionLevel = ov.sanctionLevel;
      if (ov.tariffRate !== undefined) rel.tariffRate = ov.tariffRate;
      if (ov.fta !== undefined) rel.fta = ov.fta;
      rel.geopoliticalState = classifyGeopoliticalState(rel);
    }

    for (const tp of this.scenario.tradePolicyOverrides) {
      const rel = this.relations.get(relationKey(tp.from, tp.to));
      if (!rel) continue;
      if (tp.sanctionLevel !== undefined) rel.sanctionLevel = tp.sanctionLevel;
      if (tp.tariffRate !== undefined) rel.tariffRate = tp.tariffRate;
      rel.geopoliticalState = classifyGeopoliticalState(rel);
    }

    // 4. Gravity Priors & Markets (all 6 commodities)
    this.gravityPriors = buildCalibratedGravityPriors(
      this.countries,
      this.relations,
      ALL_COMMODITIES,
      this.config,
    );

    this.markets = {
      crude: this.initMarket('crude', 'kt/wk'),
      lng: this.initMarket('lng', 'kt/wk'),
      grain: this.initMarket('grain', 'kt/wk'),
      natural_gas: this.initMarket('natural_gas', 'kt/wk'),
      fertilizer: this.initMarket('fertilizer', 'kt/wk'),
      semiconductors: this.initMarket('semiconductors', 'kt/wk'),
    };

    // Baseline tick-0 allocation
    this.runTradeAndBalances([]);
  }

  private initMarket(id: CommodityId, unit: string): CommodityMarketState {
    const p = this.config.commodities[id];
    const refPrice = p.referencePriceUsdPerTon.value;
    return {
      id,
      unit,
      referencePriceUsdPerTon: refPrice,
      currentPriceUsdPerTon: refPrice,
      indexValue: refPrice * p.conversionFactorToIndex.value,
      indexLabel: p.indexLabel,
      totalSupplyKt: 0,
      totalDemandKt: 0,
      unmetDemandKt: 0,
    };
  }

  public intervene(input: Omit<ManualIntervention, 'id' | 'tick'>): ManualIntervention {
    const record: ManualIntervention = {
      ...input,
      id: `intv-${this.tickCount}-${this.interventions.length + 1}`,
      tick: this.tickCount,
    };
    this.interventions.push(record);
    const tickEvents: CausalEvent[] = [];

    if (input.type === 'chokepoint_status') {
      const cp = this.chokepoints[input.targetId];
      if (cp) {
        const status = String(input.value) as ChokepointStatus;
        cp.status = status;
        cp.capacityFraction = status === 'closed' ? 0 : status === 'restricted' ? 0.3 : status === 'harassed' ? 0.65 : 1;
        cp.riskIndex = status === 'closed' ? 0.95 : status === 'restricted' ? 0.65 : status === 'harassed' ? 0.35 : 0.03;
        cp.warRiskPremiumAdd = cp.riskIndex * 0.045;
        cp.incidentCount += 1;
        tickEvents.push({
          id: `ev-${this.tickCount}-${record.id}`,
          tick: this.tickCount,
          category: 'chokepoint',
          chokepointId: cp.id,
          summary: `[INTERVENTION] ${cp.name} manually set to ${status.toUpperCase()}. ${input.description}`,
          metrics: { status, capacityFraction: cp.capacityFraction },
          causedByIds: [],
          isIntervention: true,
        });
      }
    } else if (input.type === 'environmental_shock') {
      const envType = (String(input.value) as EnvironmentalEventType) || 'drought';
      this.environmentalEvents.push({
        id: `env-${record.id}`,
        type: envType,
        targetId: input.targetId,
        startTick: this.tickCount,
        durationTicks: 10,
        severity: 0.75,
        description: input.description,
        active: false,
        isManualIntervention: true,
      });
    } else if (input.type === 'sanction') {
      const rel = this.relations.get(input.targetId);
      if (rel) {
        rel.sanctionLevel = clamp(Number(input.value) || 0.85, 0, 1);
        rel.geopoliticalState = classifyGeopoliticalState(rel);
        this.messages.push(
          createDiplomaticMessage({
            tick: this.tickCount,
            from: rel.from,
            to: rel.to,
            type: 'SANCTION_NOTICE',
            payload: `Manual sanction intervention (${Math.round(rel.sanctionLevel * 100)}%): ${input.description}`,
            priority: 'high',
          }),
        );
        tickEvents.push({
          id: `ev-${this.tickCount}-${record.id}`,
          tick: this.tickCount,
          category: 'diplomacy',
          actor: rel.from,
          target: rel.to,
          summary: `[INTERVENTION] Sanctions on ${input.targetId} set to ${Math.round(rel.sanctionLevel * 100)}%.`,
          metrics: { sanctionLevel: rel.sanctionLevel },
          causedByIds: [],
          isIntervention: true,
        });
      }
    } else if (input.type === 'demand_surge') {
      const mult = clamp(Number(input.value) || 1.2, 0.5, 2.5);
      const commodity = input.targetId as CommodityId;
      for (const c of Object.values(this.countries)) {
        if (ALL_COMMODITIES.includes(commodity)) {
          c.baselineDemandWeekly[commodity] *= mult;
        }
      }
      tickEvents.push({
        id: `ev-${this.tickCount}-${record.id}`,
        tick: this.tickCount,
        category: 'shock',
        commodity: ALL_COMMODITIES.includes(commodity) ? commodity : undefined,
        summary: `[INTERVENTION] Global demand surge (${Math.round((mult - 1) * 100)}%) applied to ${input.targetId}.`,
        metrics: { multiplier: mult },
        causedByIds: [],
        isIntervention: true,
      });
    } else if (input.type === 'trade_disruption') {
      const country = this.countries[input.targetId];
      if (country) {
        const factor = clamp(Number(input.value) || 0.65, 0.1, 1);
        country.productionWeekly.crude *= factor;
        country.productionWeekly.grain *= factor;
        tickEvents.push({
          id: `ev-${this.tickCount}-${record.id}`,
          tick: this.tickCount,
          category: 'trade',
          actor: country.iso3,
          summary: `[INTERVENTION] Trade/output disruption on ${country.name} (factor ${factor}).`,
          metrics: { factor },
          causedByIds: [],
          isIntervention: true,
        });
      }
    }

    this.allEvents.push(...tickEvents);
    return record;
  }

  private applyScheduledShocks(tickEvents: CausalEvent[]): void {
    for (const shock of this.scenario.shockSchedule) {
      if (shock.tick !== this.tickCount) continue;

      if (shock.type === 'chokepoint_status') {
        const cp = this.chokepoints[shock.targetId];
        if (!cp) continue;
        const status = String(shock.value) as ChokepointStatus;
        cp.status = status;
        cp.capacityFraction =
          status === 'closed' ? 0 : status === 'restricted' ? 0.3 : status === 'harassed' ? 0.65 : 1;
        cp.riskIndex =
          status === 'closed' ? 0.95 : status === 'restricted' ? 0.65 : status === 'harassed' ? 0.35 : 0.05;
        cp.warRiskPremiumAdd = cp.riskIndex * 0.045;
        cp.incidentCount += 1;

        tickEvents.push({
          id: `ev-${this.tickCount}-shock-${cp.id}`,
          tick: this.tickCount,
          category: 'shock',
          chokepointId: cp.id,
          summary: `Shock: ${cp.name} status changed to ${status.toUpperCase()} (${shock.description}).`,
          metrics: { capacityFraction: cp.capacityFraction, riskIndex: cp.riskIndex },
          causedByIds: [],
        });
      } else if (shock.type === 'sanction') {
        const rel = this.relations.get(shock.targetId);
        if (rel) {
          rel.sanctionLevel = Number(shock.value);
          rel.geopoliticalState = classifyGeopoliticalState(rel);
          this.messages.push(
            createDiplomaticMessage({
              tick: this.tickCount,
              from: rel.from,
              to: rel.to,
              type: 'SANCTION_NOTICE',
              payload: shock.description,
              priority: 'high',
            }),
          );
          tickEvents.push({
            id: `ev-${this.tickCount}-shock-sanc-${shock.targetId}`,
            tick: this.tickCount,
            category: 'shock',
            actor: rel.from,
            target: rel.to,
            summary: `Shock: Sanction level ${shock.targetId} set to ${rel.sanctionLevel} (${shock.description}).`,
            metrics: { sanctionLevel: rel.sanctionLevel },
            causedByIds: [],
          });
        }
      } else if (shock.type === 'tariff') {
        const rel = this.relations.get(shock.targetId);
        if (rel) {
          rel.tariffRate = Number(shock.value);
          rel.geopoliticalState = classifyGeopoliticalState(rel);
        }
      } else if (shock.type === 'supply_disruption') {
        const country = this.countries[shock.targetId];
        if (country) {
          const factor = clamp(Number(shock.value), 0, 1);
          country.productionWeekly.crude *= factor;
          country.productionWeekly.grain *= Math.max(0.4, factor);
        }
      } else if (shock.type === 'environmental') {
        const envType = (String(shock.value) as EnvironmentalEventType) || 'drought';
        this.environmentalEvents.push({
          id: `env-sched-${this.tickCount}-${shock.targetId}`,
          type: envType,
          targetId: shock.targetId,
          startTick: this.tickCount,
          durationTicks: 12,
          severity: 0.7,
          description: shock.description,
          active: false,
        });
      } else if (shock.type === 'demand_surge') {
        const mult = clamp(Number(shock.value) || 1.15, 0.5, 2.5);
        const commodity = shock.targetId as CommodityId;
        if (ALL_COMMODITIES.includes(commodity)) {
          for (const c of Object.values(this.countries)) {
            c.baselineDemandWeekly[commodity] *= mult;
          }
          tickEvents.push({
            id: `ev-${this.tickCount}-shock-dem-${commodity}`,
            tick: this.tickCount,
            category: 'shock',
            commodity,
            summary: `Demand surge: global ${commodity} demand scaled by ${mult.toFixed(2)}x (${shock.description}).`,
            metrics: { multiplier: mult },
            causedByIds: [],
          });
        }
      }
    }
  }

  private runTradeAndBalances(tickEvents: CausalEvent[]): void {
    const result = solveTradeAllocation({
      countries: this.countries,
      relations: this.relations,
      chokepoints: this.chokepoints,
      bypasses: this.bypasses,
      markets: this.markets,
      gravityPriors: this.gravityPriors,
      commodities: ALL_COMMODITIES,
      config: this.config,
      stockpileReleaseByCountry: this.pendingStockpileReleases,
    });

    this.lastFlows = result.flows;
    this.solverNonConvergences += result.nonConvergences;

    for (const [bpId, used] of Object.entries(result.bypassUtilizationKt)) {
      if (this.bypasses[bpId]) {
        this.bypasses[bpId]!.utilizedWeeklyKt = used;
      }
    }

    const prevShockIds = [
      ...tickEvents.filter((e) => e.category === 'shock' || e.category === 'chokepoint' || e.category === 'environment').map((e) => e.id),
      ...this.allEvents
        .filter((e) => e.category === 'shock' || e.category === 'chokepoint' || e.category === 'price')
        .slice(-4)
        .map((e) => e.id),
    ];

    for (const c of ALL_COMMODITIES) {
      let globalSupply = 0;
      let globalDemand = 0;
      let globalUnmet = 0;

      for (const country of Object.values(this.countries)) {
        const prod = country.productionWeekly[c];
        const imp = result.countryImportsWeekly[country.iso3]?.[c] ?? 0;
        const exp = result.countryExportsWeekly[country.iso3]?.[c] ?? 0;
        const release = this.pendingStockpileReleases[country.iso3]?.[c] ?? 0;

        const available = prod + imp - exp + release;
        const demand = country.baselineDemandWeekly[c];
        let unmet = Math.max(0, demand - available);

        if (unmet > 0 && country.stockpiles[c] > 0) {
          const maxAutoDraw = Math.min(
            unmet,
            country.stockpiles[c] * this.config.decisions.stockpileMaxWeeklyReleaseFrac.value,
          );
          if (maxAutoDraw > 0.5) {
            country.stockpiles[c] = Math.max(0, country.stockpiles[c] - maxAutoDraw);
            unmet -= maxAutoDraw;
            if (c === 'crude' || c === 'lng' || c === 'grain') {
              tickEvents.push({
                id: `ev-${this.tickCount}-draw-${country.iso3}-${c}`,
                tick: this.tickCount,
                category: 'stockpile',
                actor: country.iso3,
                commodity: c,
                summary: `${country.name} draws down ${Math.round(maxAutoDraw)} kt of ${c} reserves to cover import shortfall.`,
                metrics: { drawdownKt: Math.round(maxAutoDraw), remainingKt: Math.round(country.stockpiles[c]) },
                causedByIds: prevShockIds,
              });
            }
          }
        } else if (unmet === 0 && this.tickCount > 0) {
          const targetKt = (demand * this.config.decisions.stockpileTargetCoverDays.value) / 7;
          if (country.stockpiles[c] < targetKt && country.stockpiles[c] < country.stockpileCapacity[c]) {
            const refill = Math.min(
              demand * 0.015,
              targetKt - country.stockpiles[c],
              country.stockpileCapacity[c] - country.stockpiles[c],
            );
            country.stockpiles[c] += refill;
          }
        }

        country.actualSupplyWeekly[c] = Math.max(0, available);
        country.unmetDemandWeekly[c] = Math.max(0, unmet);
        country.daysOfCover[c] = demand > 0 ? (country.stockpiles[c] / demand) * 7 : 999;

        globalSupply += prod;
        globalDemand += demand;
        globalUnmet += Math.max(0, unmet);
      }

      const market = this.markets[c];
      market.totalSupplyKt = globalSupply;
      market.totalDemandKt = globalDemand;
      market.unmetDemandKt = globalUnmet;
    }

    // Elastic price clearing, freight/insurance contagion, and inflation/stability feedback
    const marketStats = updateMarketsAndContagion({
      tick: this.tickCount,
      countries: this.countries,
      chokepoints: this.chokepoints,
      markets: this.markets,
      flows: this.lastFlows,
      config: this.config,
      tickEvents,
      commodities: ALL_COMMODITIES,
    });
    this.globalFreightIndex = marketStats.globalFreightIndex;
    this.avgWarRiskPremiumPct = marketStats.avgWarRiskPremiumPct;

    // Food-Energy-Tech Nexus & Macro/Domestic/Military coupling
    const gasRatio = this.markets.natural_gas.currentPriceUsdPerTon / Math.max(1, this.markets.natural_gas.referencePriceUsdPerTon);
    const grainRatio = this.markets.grain.currentPriceUsdPerTon / Math.max(1, this.markets.grain.referencePriceUsdPerTon);
    const semiRatio = this.markets.semiconductors.currentPriceUsdPerTon / Math.max(1, this.markets.semiconductors.referencePriceUsdPerTon);

    // Pre-compute import/export value balance per country in one pass (O(F))
    const importsByIso = new Map<string, number>();
    const exportsByIso = new Map<string, number>();
    const throughCpByIso = new Map<string, number>();
    const pairVolByIso = new Map<string, Map<string, number>>();
    const impValByIso = new Map<string, number>();
    const expValByIso = new Map<string, number>();

    for (const f of this.lastFlows) {
      importsByIso.set(f.importer, (importsByIso.get(f.importer) ?? 0) + f.allocatedKt);
      exportsByIso.set(f.exporter, (exportsByIso.get(f.exporter) ?? 0) + f.allocatedKt);
      const valUsdB = (f.allocatedKt * f.landedCostUsdPerTon) / 1e6;
      impValByIso.set(f.importer, (impValByIso.get(f.importer) ?? 0) + valUsdB);
      expValByIso.set(f.exporter, (expValByIso.get(f.exporter) ?? 0) + valUsdB);
      if (f.chokepointsTraversed.length > 0) {
        throughCpByIso.set(f.importer, (throughCpByIso.get(f.importer) ?? 0) + f.allocatedKt);
      }
      let m = pairVolByIso.get(f.importer);
      if (!m) {
        m = new Map();
        pairVolByIso.set(f.importer, m);
      }
      m.set(f.exporter, (m.get(f.exporter) ?? 0) + f.allocatedKt);
    }

    for (const country of Object.values(this.countries)) {
      const iso = country.iso3;
      const totalImp = importsByIso.get(iso) ?? 0;
      if (totalImp > 0) {
        country.chokepointExposure = Math.min(1, (throughCpByIso.get(iso) ?? 0) / totalImp);
        let hhi = 0;
        const m = pairVolByIso.get(iso);
        if (m) {
          for (const vol of m.values()) {
            const share = vol / totalImp;
            hhi += share * share;
          }
        }
        country.tradeDependencyIndex = Math.min(1, hhi * 0.6 + country.chokepointExposure * 0.4);
      } else {
        country.chokepointExposure = 0;
        country.tradeDependencyIndex = 0;
      }

      // Weekly net trade balance annualized (USD bn)
      country.tradeBalanceUsdBillions = Math.round(((expValByIso.get(iso) ?? 0) - (impValByIso.get(iso) ?? 0)) * 52 * 10) / 10;

      // Food-Energy-Tech Nexus:
      // 1) Natural gas price shock dampens fertilizer production slightly
      const baseFert = this.baselineFertilizerProduction[iso] ?? country.productionWeekly.fertilizer;
      const gasFertFactor = clamp(1 - Math.max(0, gasRatio - 1) * 0.14, 0.65, 1.05);
      country.productionWeekly.fertilizer += (baseFert * gasFertFactor - country.productionWeekly.fertilizer) * 0.25;

      // 2) Fertilizer shortfall affects grain yield softly
      const fertShortfall = country.baselineDemandWeekly.fertilizer > 0
        ? country.unmetDemandWeekly.fertilizer / country.baselineDemandWeekly.fertilizer
        : 0;
      const grainTargetFertPenalty = clamp(1 - fertShortfall * country.fertilizerDependence * 0.22, 0.72, 1);
      const baseGrain = this.baselineGrainProduction[iso] ?? country.productionWeekly.grain;
      if (this.environmentalEvents.every((e) => !e.active || e.targetId !== iso)) {
        country.productionWeekly.grain += (baseGrain * grainTargetFertPenalty - country.productionWeekly.grain) * 0.12;
      }

      // 3) Semiconductor shortage & price pressure affect industrial capacity & defense readiness
      const semiShortfall = country.baselineDemandWeekly.semiconductors > 0
        ? country.unmetDemandWeekly.semiconductors / country.baselineDemandWeekly.semiconductors
        : 0;
      const targetIndCap = clamp(1 - semiShortfall * country.semiconductorDependence * 0.35 - Math.max(0, semiRatio - 1) * 0.04, 0.45, 1);
      country.industrialCapacity = clamp((country.industrialCapacity ?? 1) + (targetIndCap - (country.industrialCapacity ?? 1)) * 0.18, 0.4, 1);

      // 4) Food affordability, unrest, approval, unemployment, GDP growth
      const foodShock = Math.max(0, grainRatio - 1) * country.foodImportShare * 0.55;
      country.foodAffordability = clamp(1 - country.foodImportShare * 0.3 - country.inflationRate * 0.8 - foodShock, 0.12, 0.98);
      country.socialUnrest = clamp((100 - country.stability) / 130 + (1 - country.foodAffordability) * 0.2, 0.02, 0.95);
      country.govApproval = clamp(country.stability * 0.72 + country.foodAffordability * 20 - (country.warExhaustion ?? 0) * 0.2, 10, 95);
      country.unemploymentRate = clamp(0.04 + (1 - country.industrialCapacity) * 0.14 + (100 - country.stability) * 0.001, 0.02, 0.3);
      country.gdpGrowthAnnual = Math.round((0.024 - (country.inflationRate - 0.03) * 0.22 - (1 - country.industrialCapacity) * 0.08) * 1000) / 1000;

      // 5) Military readiness & war exhaustion
      const atWarCount = Array.from(this.relations.values()).filter((r) => r.from === iso && (r.atWar || r.currentRung >= 6)).length;
      if (atWarCount > 0) {
        country.warExhaustion = clamp((country.warExhaustion ?? 0) + 1.8 * atWarCount, 0, 100);
        country.military.mobilization = clamp((country.military.mobilization ?? 0.15) + 0.04, 0.15, 0.95);
      } else {
        country.warExhaustion = clamp((country.warExhaustion ?? 0) - 0.4, 0, 100);
        country.military.mobilization = clamp((country.military.mobilization ?? 0.15) - 0.01, 0.12, 0.95);
      }
      const targetReadiness = clamp(
        (country.military.readiness ?? 75) +
          (country.industrialCapacity - 0.85) * 3 -
          (country.warExhaustion ?? 0) * 0.05,
        30,
        98,
      );
      country.military.readiness = Math.round(targetReadiness * 10) / 10;

      // 6) Dynamic archetype adaptation under severe stress
      if (this.tickCount > 0 && this.tickCount % 12 === 0) {
        if ((country.warExhaustion ?? 0) > 65 && country.archetype === 'HawkishHostile') {
          country.archetype = 'ExportPragmatist';
        } else if (country.stability < 38 && country.archetype !== 'Isolationist') {
          country.archetype = 'Isolationist';
        }
      }
    }

    this.pendingStockpileReleases = {};
  }

  private stepInternal(): void {
    this.tickCount += 1;
    const tickEvents: CausalEvent[] = [];

    // 1. Apply scenario shocks scheduled for this tick
    this.applyScheduledShocks(tickEvents);

    // 2. Step environmental & climate events
    stepEnvironmentalSystem({
      tick: this.tickCount,
      events: this.environmentalEvents,
      countries: this.countries,
      chokepoints: this.chokepoints,
      baselineGrainProduction: this.baselineGrainProduction,
      tickEvents,
    });

    // 3. Step dyadic relations (drift, grievance decay, alliance activation)
    stepRelations(this.relations, this.countries, this.config, this.tickCount, this.rng, tickEvents);
    for (const rel of this.relations.values()) {
      rel.geopoliticalState = classifyGeopoliticalState(rel);
    }

    // 4. Country decisions in deterministic ISO order
    const isos = Object.keys(this.countries).sort();
    const causalContext = [...this.allEvents.slice(-12), ...tickEvents];
    for (const iso of isos) {
      const actor = this.countries[iso]!;
      const prevLen = causalContext.length;
      const { actionRecord, stockpileRelease } = chooseAndApplyCountryDecision({
        actor,
        countries: this.countries,
        relations: this.relations,
        chokepoints: this.chokepoints,
        config: this.config,
        tick: this.tickCount,
        rng: this.rng,
        recentEvents: causalContext,
      });
      if (causalContext.length > prevLen) {
        tickEvents.push(...causalContext.slice(prevLen));
      }
      if (actionRecord.target && actionRecord.action !== 'hold') {
        const msgType =
          actionRecord.action === 'sanction' || actionRecord.action === 'embargo'
            ? 'SANCTION_NOTICE'
            : actionRecord.action === 'ceasefire'
              ? 'CEASEFIRE_PROPOSAL'
              : actionRecord.action === 'mediate'
                ? 'DIPLOMATIC_PROPOSAL'
                : actionRecord.action === 'sign_fta'
                  ? 'TREATY_OFFER'
                  : actionRecord.action === 'rhetoric_escalate'
                    ? 'SECURITY_WARNING'
                    : actionRecord.action === 'strike'
                      ? 'ULTIMATUM'
                      : 'TRADE_PROPOSAL';
        if (this.countries[actionRecord.target]) {
          this.messages.push(
            createDiplomaticMessage({
              tick: this.tickCount,
              from: iso,
              to: actionRecord.target,
              type: msgType,
              payload: actionRecord.detail,
              priority: msgType === 'ULTIMATUM' || msgType === 'CEASEFIRE_PROPOSAL' ? 'critical' : msgType === 'SANCTION_NOTICE' ? 'high' : 'normal',
            }),
          );
        }
      }
      if (Object.keys(stockpileRelease).length > 0) {
        this.pendingStockpileReleases[iso] = stockpileRelease;
      }
    }

    // 5. Trade allocation, balances, stockpiles, nexus, and price clearing
    this.runTradeAndBalances(tickEvents);

    // 6. Decay chokepoint war risk slightly each tick if open
    for (const cp of Object.values(this.chokepoints)) {
      if (cp.status === 'open') {
        cp.riskIndex = Math.max(0.02, cp.riskIndex * 0.9);
        cp.warRiskPremiumAdd = cp.riskIndex * 0.03;
      }
    }

    this.allEvents.push(...tickEvents);
    if (this.allEvents.length > 500) {
      this.allEvents = this.allEvents.slice(-500);
    }
    if (this.messages.length > 160) {
      this.messages = this.messages.slice(-160);
    }
  }

  public step(): SimSnapshot {
    this.stepInternal();
    return this.getSnapshot();
  }

  public run(ticks: number): SimSnapshot {
    for (let i = 0; i < ticks; i++) {
      this.stepInternal();
    }
    return this.getSnapshot();
  }

  public getSnapshot(): SimSnapshot {
    const cpStress = Object.values(this.chokepoints).reduce((acc, cp) => acc + (1 - cp.capacityFraction), 0);
    const avgUnmetRatio =
      ALL_COMMODITIES.reduce(
        (acc, c) => acc + this.markets[c].unmetDemandKt / Math.max(1, this.markets[c].totalDemandKt),
        0,
      ) / ALL_COMMODITIES.length;
    const globalTradeStress = Math.min(100, Math.round((cpStress * 18 + avgUnmetRatio * 120) * 10) / 10);

    const agents = buildSimAgentsSnapshot({
      tick: this.tickCount,
      flows: this.lastFlows,
      countries: this.countries,
      chokepoints: this.chokepoints,
    });

    return structuredClone({
      tick: this.tickCount,
      date: addWeeksToIsoDate(this.scenario.startDate, this.tickCount),
      scenarioId: this.scenario.id,
      globalTradeStress,
      globalFreightIndex: this.globalFreightIndex,
      avgWarRiskPremiumPct: this.avgWarRiskPremiumPct,
      countries: this.countries,
      chokepoints: this.chokepoints,
      bypasses: this.bypasses,
      markets: this.markets,
      flows: this.lastFlows,
      relations: Array.from(this.relations.values()),
      recentEvents: this.allEvents.slice(-80),
      messages: this.messages.slice(-40),
      environmentalEvents: this.environmentalEvents,
      interventions: this.interventions,
      agents,
      solverNonConvergences: this.solverNonConvergences,
    });
  }

  public getEventLog(): readonly CausalEvent[] {
    return this.allEvents;
  }

  public getMessages(): readonly DiplomaticMessage[] {
    return this.messages;
  }
}
