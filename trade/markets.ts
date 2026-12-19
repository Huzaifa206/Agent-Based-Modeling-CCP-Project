import type { SimConfig } from '@sim/config';
import type {
  BilateralFlow,
  CausalEvent,
  ChokepointState,
  CommodityId,
  CommodityMarketState,
  CountryState,
} from '@sim/types';

export interface MarketUpdateResult {
  globalFreightIndex: number; // baseline = 100
  avgWarRiskPremiumPct: number;
  fleetAbsorptionMultiplier: number;
}

/**
 * Updates global shipping fleet utilization, war-risk insurance premiums,
 * elastic commodity prices (logging elasticity source), and macro contagion
 * (import cost pass-through -> inflation -> stability).
 */
export function updateMarketsAndContagion(params: {
  tick: number;
  countries: Record<string, CountryState>;
  chokepoints: Record<string, ChokepointState>;
  markets: Record<CommodityId, CommodityMarketState>;
  flows: readonly BilateralFlow[];
  config: SimConfig;
  tickEvents: CausalEvent[];
  commodities: readonly CommodityId[];
}): MarketUpdateResult {
  const { tick, countries, chokepoints, markets, flows, config, tickEvents, commodities } = params;

  // 1. Compute global shipping vessel-day absorption & freight multiplier
  // Baseline ton-km proxy vs current ton-km with detours & chokepoint delays
  let totalAllocatedKt = 0;
  let totalBaselineKt = 0;
  let weightedFreight = 0;
  let weightedInsurance = 0;
  let detourVolumeKt = 0;

  for (const f of flows) {
    totalAllocatedKt += f.allocatedKt;
    totalBaselineKt += f.baselineKt;
    weightedFreight += f.freightUsdPerTon * f.allocatedKt;
    weightedInsurance += f.insuranceUsdPerTon * f.allocatedKt;
    if (f.routeId.includes('-cape') || f.routeId.includes('-pacific') || f.bypassUsedId) {
      detourVolumeKt += f.allocatedKt;
    }
  }

  const detourRatio = totalAllocatedKt > 0 ? detourVolumeKt / totalAllocatedKt : 0;
  const disruptedChokepoints = Object.values(chokepoints).filter((cp) => cp.status !== 'open');
  const chokepointSeverity = disruptedChokepoints.reduce(
    (acc, cp) => acc + (1 - cp.capacityFraction) * (0.5 + cp.riskIndex * 0.5),
    0,
  );

  // Fleet absorption: reroutes absorb vessel days, tightening spot tanker/carrier supply
  const fleetAbsorptionMultiplier = 1 + detourRatio * 0.45 + chokepointSeverity * 0.32;
  const avgFreight = totalAllocatedKt > 0 ? weightedFreight / totalAllocatedKt : 15;
  const globalFreightIndex = Math.round((100 * fleetAbsorptionMultiplier * (avgFreight / 15)) * 10) / 10;

  const avgIns = totalAllocatedKt > 0 ? weightedInsurance / totalAllocatedKt : 1.5;
  const avgWarRiskPremiumPct = Math.round((avgIns / 450) * 10000) / 100; // % of cargo value

  // Find root shock/chokepoint event IDs from this tick or recent disruptions for causal linking
  const rootCausalIds = tickEvents
    .filter((e) => e.category === 'shock' || e.category === 'chokepoint')
    .map((e) => e.id);

  // Emit insurance & freight surge event if materially elevated
  if (chokepointSeverity > 0.25 && tickEvents.some((e) => e.category === 'shock' || e.category === 'chokepoint')) {
    tickEvents.push({
      id: `ev-${tick}-freight-ins`,
      tick,
      category: 'trade',
      summary: `Shipping freight index hits ${globalFreightIndex.toFixed(1)} (fleet absorption ${fleetAbsorptionMultiplier.toFixed(2)}x); war-risk insurance rises to ${avgWarRiskPremiumPct.toFixed(2)}%.`,
      metrics: {
        globalFreightIndex,
        fleetAbsorptionMultiplier: Math.round(fleetAbsorptionMultiplier * 100) / 100,
        avgWarRiskPremiumPct,
      },
      causedByIds: rootCausalIds,
    });
  }

  // 2. Elastic price clearing per commodity
  const priceEventIds: string[] = [];

  for (const c of commodities) {
    const market = markets[c];
    const cParams = config.commodities[c];
    const epsD = Math.abs(cParams.demandElasticity.value);
    const epsS = cParams.supplyElasticity.value;
    const prevPrice = market.currentPriceUsdPerTon;

    // Effective scarcity ratio includes physical unmet demand + shipping friction premium
    const scarcityRatio =
      market.totalDemandKt > 0 ? market.unmetDemandKt / market.totalDemandKt : 0;
    const logisticsSurchargeRatio =
      c === 'crude' || c === 'lng'
        ? Math.max(0, fleetAbsorptionMultiplier - 1) * 0.22
        : Math.max(0, fleetAbsorptionMultiplier - 1) * 0.14;

    // Price clears via documented demand & supply elasticities: dP/P = dQ / (|epsD| + epsS)
    const equilibriumPrice =
      cParams.referencePriceUsdPerTon.value *
      (1 + scarcityRatio / Math.max(0.05, epsD + epsS) + logisticsSurchargeRatio);

    market.currentPriceUsdPerTon +=
      (equilibriumPrice - market.currentPriceUsdPerTon) * cParams.priceInertia.value;
    const refP = cParams.referencePriceUsdPerTon.value;
    market.currentPriceUsdPerTon = Math.max(refP * 0.3, Math.min(refP * 4.5, market.currentPriceUsdPerTon));
    market.indexValue = market.currentPriceUsdPerTon * cParams.conversionFactorToIndex.value;

    const pctChange = prevPrice > 0 ? ((market.currentPriceUsdPerTon - prevPrice) / prevPrice) * 100 : 0;
    if (Math.abs(pctChange) >= 3.0) {
      const evId = `ev-${tick}-price-${c}`;
      priceEventIds.push(evId);
      tickEvents.push({
        id: evId,
        tick,
        category: 'price',
        commodity: c,
        summary: `${c.toUpperCase()} price moves ${pctChange >= 0 ? '+' : ''}${pctChange.toFixed(1)}% to ${market.indexValue.toFixed(1)} ${market.indexLabel} (elasticity ${cParams.demandElasticity.value}, ${cParams.demandElasticity.source}).`,
        metrics: {
          priceUsdPerTon: Math.round(market.currentPriceUsdPerTon * 10) / 10,
          indexValue: Math.round(market.indexValue * 100) / 100,
          pctChange: Math.round(pctChange * 10) / 10,
          demandElasticity: cParams.demandElasticity.value,
          elasticitySource: cParams.demandElasticity.source,
        },
        causedByIds: rootCausalIds,
      });
    }
  }

  // 3. Second & third-order contagion: landed cost inflation -> domestic stability & currency pressure
  const crudePriceRatio =
    markets.crude.currentPriceUsdPerTon / config.commodities.crude.referencePriceUsdPerTon.value;
  const lngPriceRatio =
    markets.lng.currentPriceUsdPerTon / config.commodities.lng.referencePriceUsdPerTon.value;
  const grainPriceRatio =
    markets.grain.currentPriceUsdPerTon / config.commodities.grain.referencePriceUsdPerTon.value;

  for (const country of Object.values(countries)) {
    const netCrudeImpRatio =
      country.baselineDemandWeekly.crude > 0
        ? Math.max(0, country.baselineDemandWeekly.crude - country.productionWeekly.crude) /
          country.baselineDemandWeekly.crude
        : 0;
    const netGrainImpRatio =
      country.baselineDemandWeekly.grain > 0
        ? Math.max(0, country.baselineDemandWeekly.grain - country.productionWeekly.grain) /
          country.baselineDemandWeekly.grain
        : 0;

    const energyCostShock = Math.max(0, (crudePriceRatio - 1) * 0.65 + (lngPriceRatio - 1) * 0.35);
    const foodCostShock = Math.max(0, grainPriceRatio - 1);

    const importedInflationDelta =
      energyCostShock * (0.015 + netCrudeImpRatio * 0.03) +
      foodCostShock * (0.008 + country.foodImportShare * 0.025 + netGrainImpRatio * 0.02);

    // Mean-reverting inflation plus imported cost pass-through
    country.inflationRate = Math.max(
      0.005,
      Math.min(1.5, country.inflationRate * 0.96 + 0.03 * 0.04 + importedInflationDelta * 0.25),
    );

    // Currency pressure rises on net importers during energy/food price spikes
    if (netCrudeImpRatio > 0.3 && energyCostShock > 0.15) {
      country.currencyPressure = Math.min(1, country.currencyPressure + energyCostShock * 0.02);
    } else {
      country.currencyPressure = Math.max(0.03, country.currencyPressure * 0.985);
    }

    // Domestic stability impacted by inflation & unmet physical supply
    const unmetCrudeFrac =
      country.baselineDemandWeekly.crude > 0
        ? country.unmetDemandWeekly.crude / country.baselineDemandWeekly.crude
        : 0;
    const unmetGrainFrac =
      country.baselineDemandWeekly.grain > 0
        ? country.unmetDemandWeekly.grain / country.baselineDemandWeekly.grain
        : 0;
    const lowCoverStress =
      country.daysOfCover.crude < config.decisions.stockpileLowCoverDays.value ? 0.35 : 0;

    const stabDelta =
      -(unmetCrudeFrac * 3.0 + unmetGrainFrac * 4.5 + importedInflationDelta * 8 + lowCoverStress) +
      0.15;
    country.stability = Math.max(0, Math.min(100, country.stability + stabDelta));
  }

  return {
    globalFreightIndex,
    avgWarRiskPremiumPct,
    fleetAbsorptionMultiplier,
  };
}
