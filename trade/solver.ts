import type { SimConfig } from '@sim/config';
import type {
  BilateralFlow,
  ChokepointState,
  CommodityId,
  CommodityMarketState,
  CountryState,
  DyadRelation,
  PipelineBypass,
} from '@sim/types';
import type { GravityPriorTable } from './gravity';
import { getCandidateRoutes, type CandidateRoute } from './routes';

export interface TradeAllocationResult {
  flows: BilateralFlow[];
  countryImportsWeekly: Record<string, Record<CommodityId, number>>;
  countryExportsWeekly: Record<string, Record<CommodityId, number>>;
  chokepointUtilizationKt: Record<string, number>;
  bypassUtilizationKt: Record<string, number>;
  nonConvergences: number;
}

interface CandidatePairOption {
  exporter: string;
  importer: string;
  route: CandidateRoute;
  landedCost: number;
  freight: number;
  insurance: number;
  priorKt: number;
  sanctionLevel: number;
  leakageVia: string | null;
  isContractSticky: boolean;
  logitScore: number;
}

function getRelation(
  relations: Map<string, DyadRelation>,
  from: string,
  to: string,
): DyadRelation | undefined {
  return relations.get(`${from}->${to}`);
}

function findNeutralIntermediary(
  exporter: string,
  importer: string,
  countries: Record<string, CountryState>,
  relations: Map<string, DyadRelation>,
): string | null {
  let bestIso: string | null = null;
  let bestScore = -Infinity;
  for (const iso of Object.keys(countries)) {
    if (iso === exporter || iso === importer) continue;
    const relExp = getRelation(relations, iso, exporter);
    const relImp = getRelation(relations, importer, iso);
    const sancExp = relExp?.sanctionLevel ?? 0;
    const sancImp = relImp?.sanctionLevel ?? 0;
    if (sancExp > 0.25 || sancImp > 0.25) continue;
    const score = (relExp?.score ?? 0) + (relImp?.score ?? 0);
    if (score > bestScore) {
      bestScore = score;
      bestIso = iso;
    }
  }
  return bestIso;
}

/**
 * Capacity-constrained multinomial logit bilateral trade allocation solver.
 * Allocates importer demand across exporters and candidate routes subject to:
 * - Sanctions & embargoes (with partial third-country leakage)
 * - Long-term contract stickiness
 * - Chokepoint capacity constraints & dynamic war-risk insurance
 * - Pipeline bypass capacity constraints
 * - Exporter surplus production caps
 * Iterates overflow redistribution up to config.solver.maxIterations.
 */
export function solveTradeAllocation(params: {
  countries: Record<string, CountryState>;
  relations: Map<string, DyadRelation>;
  chokepoints: Record<string, ChokepointState>;
  bypasses: Record<string, PipelineBypass>;
  markets: Record<CommodityId, CommodityMarketState>;
  gravityPriors: GravityPriorTable;
  commodities: readonly CommodityId[];
  config: SimConfig;
  stockpileReleaseByCountry?: Record<string, Partial<Record<CommodityId, number>>>;
}): TradeAllocationResult {
  const {
    countries,
    relations,
    chokepoints,
    bypasses,
    markets,
    gravityPriors,
    commodities,
    config,
    stockpileReleaseByCountry,
  } = params;

  const flows: BilateralFlow[] = [];
  const countryImportsWeekly: Record<string, Record<CommodityId, number>> = {};
  const countryExportsWeekly: Record<string, Record<CommodityId, number>> = {};
  const chokepointUsed: Record<string, number> = {};
  const bypassUsed: Record<string, number> = {};

  for (const iso of Object.keys(countries)) {
    countryImportsWeekly[iso] = { crude: 0, lng: 0, grain: 0, natural_gas: 0, fertilizer: 0, semiconductors: 0 };
    countryExportsWeekly[iso] = { crude: 0, lng: 0, grain: 0, natural_gas: 0, fertilizer: 0, semiconductors: 0 };
  }
  for (const cpId of Object.keys(chokepoints)) {
    chokepointUsed[cpId] = 0;
  }
  for (const bpId of Object.keys(bypasses)) {
    bypassUsed[bpId] = 0;
  }

  let nonConvergences = 0;
  const maxIter = config.solver.maxIterations.value;
  const tol = config.solver.convergenceToleranceKt.value;
  const contractBreakThresh = config.solver.contractBreakSanctionThreshold.value;
  const leakageShare = config.solver.sanctionLeakageShare.value;
  const leakageSurcharge = config.solver.sanctionLeakageSurchargeUsdPerTon.value;
  const riskPerPoint = config.solver.riskPremiumPerHostilityPoint.value;

  for (const c of commodities) {
    const market = markets[c];
    const cParams = config.commodities[c];
    const price = market.currentPriceUsdPerTon;
    const beta = cParams.logitBeta.value;
    const contractShare = cParams.longTermContractShare.value;

    // Exporter available supply & importer net demand
    const remainingSupply: Record<string, number> = {};
    const remainingDemand: Record<string, number> = {};

    for (const country of Object.values(countries)) {
      const release = stockpileReleaseByCountry?.[country.iso3]?.[c] ?? 0;
      const net = country.productionWeekly[c] + release - country.baselineDemandWeekly[c];
      if (net > 0) {
        remainingSupply[country.iso3] = net;
      } else if (net < 0) {
        remainingDemand[country.iso3] = -net;
      }
    }

    // Build candidate pair-route options per importer
    const importerOptions = new Map<string, CandidatePairOption[]>();

    for (const impIso of Object.keys(remainingDemand)) {
      const imp = countries[impIso]!;
      const options: CandidatePairOption[] = [];

      for (const expIso of Object.keys(remainingSupply)) {
        const exp = countries[expIso]!;
        const prior = gravityPriors[c]?.[expIso]?.[impIso] ?? 0.1;
        const relImpExp = getRelation(relations, impIso, expIso);
        const relExpImp = getRelation(relations, expIso, impIso);
        const sanctionLevel = Math.max(
          relImpExp?.sanctionLevel ?? 0,
          relExpImp?.sanctionLevel ?? 0,
        );
        const tariffRate = relImpExp?.tariffRate ?? 0.05;
        const relScore = relImpExp?.score ?? 0;

        const candidates = getCandidateRoutes(exp, imp, c, bypasses);
        // Pick lowest-cost viable route (and keep bypass if available)
        let bestNormal: CandidatePairOption | null = null;
        let bestBypass: CandidatePairOption | null = null;

        for (const route of candidates) {
          // Check if any chokepoint on route is fully closed
          let minCapFrac = 1;
          let cpRiskSum = 0;
          let cpWarPremium = 0;
          for (const cpId of route.chokepoints) {
            const cp = chokepoints[cpId];
            if (!cp) continue;
            minCapFrac = Math.min(minCapFrac, cp.capacityFraction);
            cpRiskSum += cp.riskIndex;
            cpWarPremium += cp.warRiskPremiumAdd;
          }
          if (minCapFrac <= 0.001) continue;

          const bypass = route.bypassId ? bypasses[route.bypassId] : null;
          if (bypass && (!bypass.operational || bypass.weeklyCapacityKt <= 0)) continue;

          const congestionMult = 1 + (1 - minCapFrac) * 0.65 + (route.isDetour ? 0.15 : 0);
          const freight =
            cParams.baseFreightPer1000KmUsdPerTon.value *
            (route.distanceKm / 1000) *
            congestionMult;
          const insurance =
            price * (cParams.baseInsuranceRate.value + cpWarPremium + cpRiskSum * 0.015);
          const tariffCost = price * tariffRate;
          const riskPrem = Math.max(0, -relScore) * riskPerPoint;
          const bypassCost = bypass ? bypass.tariffSurchargePerKt : 0;

          let leakageVia: string | null = null;
          let effSanction = sanctionLevel;
          let extraLeakCost = 0;

          if (sanctionLevel >= 0.99) {
            // Full embargo blocks direct, allow partial leakage only if intermediary exists
            leakageVia = findNeutralIntermediary(expIso, impIso, countries, relations);
            if (!leakageVia) continue;
            effSanction = 1 - leakageShare * 0.4;
            extraLeakCost = leakageSurcharge * 1.4;
          } else if (sanctionLevel > 0.2) {
            leakageVia = findNeutralIntermediary(expIso, impIso, countries, relations);
            extraLeakCost = sanctionLevel * leakageSurcharge;
          }

          const landedCost =
            price + freight + insurance + tariffCost + riskPrem + bypassCost + extraLeakCost;

          // Multinomial logit weight: F_ij,c * exp(-beta * (C - refPrice))
          const openness = 1 - effSanction * (1 - leakageShare);
          const logitScore =
            Math.max(prior, 0.05) *
            openness *
            Math.exp(-beta * (landedCost - cParams.referencePriceUsdPerTon.value));

          const opt: CandidatePairOption = {
            exporter: expIso,
            importer: impIso,
            route,
            landedCost,
            freight,
            insurance,
            priorKt: prior,
            sanctionLevel,
            leakageVia,
            isContractSticky: sanctionLevel < contractBreakThresh && contractShare > 0,
            logitScore,
          };

          if (route.bypassId) {
            if (!bestBypass || opt.landedCost < bestBypass.landedCost) {
              bestBypass = opt;
            }
          } else {
            if (!bestNormal || opt.landedCost < bestNormal.landedCost) {
              bestNormal = opt;
            }
          }
        }

        if (bestNormal) options.push(bestNormal);
        if (bestBypass) options.push(bestBypass);
      }

      importerOptions.set(impIso, options);
    }

    // Track allocated volume per (exporter, importer, routeId)
    const allocMap = new Map<string, { opt: CandidatePairOption; contractKt: number; spotKt: number }>();

    const keyOf = (opt: CandidatePairOption) =>
      `${opt.exporter}|${opt.importer}|${opt.route.routeId}`;

    // Phase 1: Sticky long-term contracts (only on lowest-cost option per exporter-importer)
    for (const [impIso, options] of importerOptions.entries()) {
      const remD = remainingDemand[impIso] ?? 0;
      if (remD <= 0) continue;

      const byExp = new Map<string, CandidatePairOption>();
      for (const opt of options) {
        if (!opt.isContractSticky) continue;
        const prev = byExp.get(opt.exporter);
        if (!prev || opt.landedCost < prev.landedCost) {
          byExp.set(opt.exporter, opt);
        }
      }

      for (const opt of byExp.values()) {
        const desiredContract = Math.min(
          opt.priorKt * contractShare * (1 - opt.sanctionLevel),
          remainingDemand[impIso] ?? 0,
          remainingSupply[opt.exporter] ?? 0,
        );
        if (desiredContract <= 0) continue;

        let capLimit = desiredContract;
        if (opt.route.bypassId) {
          const bp = bypasses[opt.route.bypassId]!;
          capLimit = Math.min(capLimit, Math.max(0, bp.weeklyCapacityKt - (bypassUsed[bp.id] ?? 0)));
        }
        for (const cpId of opt.route.chokepoints) {
          const cp = chokepoints[cpId];
          if (!cp) continue;
          const avail = cp.baseWeeklyCapacityKt * cp.capacityFraction - (chokepointUsed[cpId] ?? 0);
          capLimit = Math.min(capLimit, Math.max(0, avail));
        }

        if (capLimit > 0) {
          remainingDemand[impIso] = (remainingDemand[impIso] ?? 0) - capLimit;
          remainingSupply[opt.exporter] = (remainingSupply[opt.exporter] ?? 0) - capLimit;
          if (opt.route.bypassId) {
            bypassUsed[opt.route.bypassId] = (bypassUsed[opt.route.bypassId] ?? 0) + capLimit;
          }
          for (const cpId of opt.route.chokepoints) {
            chokepointUsed[cpId] = (chokepointUsed[cpId] ?? 0) + capLimit;
          }
          allocMap.set(keyOf(opt), { opt, contractKt: capLimit, spotKt: 0 });
        }
      }
    }

    // Phase 2: Iterative multinomial logit allocation + overflow redistribution
    let converged = false;
    for (let iter = 0; iter < maxIter; iter++) {
      let allocatedThisIter = 0;

      // Proposed demands per option
      const proposals: Array<{ opt: CandidatePairOption; desired: number }> = [];

      for (const [impIso, options] of importerOptions.entries()) {
        const remD = remainingDemand[impIso] ?? 0;
        if (remD <= tol) continue;

        let scoreSum = 0;
        const viable: CandidatePairOption[] = [];
        for (const opt of options) {
          if ((remainingSupply[opt.exporter] ?? 0) <= 0.01) continue;
          if (opt.route.bypassId) {
            const bp = bypasses[opt.route.bypassId]!;
            if (bp.weeklyCapacityKt - (bypassUsed[bp.id] ?? 0) <= 0.01) continue;
          }
          let cpAvail = true;
          for (const cpId of opt.route.chokepoints) {
            const cp = chokepoints[cpId];
            if (cp && cp.baseWeeklyCapacityKt * cp.capacityFraction - (chokepointUsed[cpId] ?? 0) <= 0.01) {
              cpAvail = false;
              break;
            }
          }
          if (!cpAvail) continue;
          viable.push(opt);
          scoreSum += opt.logitScore;
        }

        if (scoreSum <= 0) continue;
        for (const opt of viable) {
          proposals.push({ opt, desired: remD * (opt.logitScore / scoreSum) });
        }
      }

      if (proposals.length === 0) {
        converged = true;
        break;
      }

      // Compute exporter scaling factors to respect remainingSupply
      const expDesired: Record<string, number> = {};
      const bpDesired: Record<string, number> = {};
      const cpDesired: Record<string, number> = {};

      for (const { opt, desired } of proposals) {
        expDesired[opt.exporter] = (expDesired[opt.exporter] ?? 0) + desired;
        if (opt.route.bypassId) {
          bpDesired[opt.route.bypassId] = (bpDesired[opt.route.bypassId] ?? 0) + desired;
        }
        for (const cpId of opt.route.chokepoints) {
          cpDesired[cpId] = (cpDesired[cpId] ?? 0) + desired;
        }
      }

      for (const { opt, desired } of proposals) {
        let scale = 1;
        const expAvail = remainingSupply[opt.exporter] ?? 0;
        if ((expDesired[opt.exporter] ?? 0) > expAvail && (expDesired[opt.exporter] ?? 0) > 0) {
          scale = Math.min(scale, expAvail / expDesired[opt.exporter]!);
        }
        if (opt.route.bypassId) {
          const bp = bypasses[opt.route.bypassId]!;
          const bpAvail = Math.max(0, bp.weeklyCapacityKt - (bypassUsed[bp.id] ?? 0));
          if ((bpDesired[bp.id] ?? 0) > bpAvail && (bpDesired[bp.id] ?? 0) > 0) {
            scale = Math.min(scale, bpAvail / bpDesired[bp.id]!);
          }
        }
        for (const cpId of opt.route.chokepoints) {
          const cp = chokepoints[cpId];
          if (!cp) continue;
          const cpAvail = Math.max(0, cp.baseWeeklyCapacityKt * cp.capacityFraction - (chokepointUsed[cpId] ?? 0));
          if ((cpDesired[cpId] ?? 0) > cpAvail && (cpDesired[cpId] ?? 0) > 0) {
            scale = Math.min(scale, cpAvail / cpDesired[cpId]!);
          }
        }

        const grant = Math.min(desired * scale, remainingDemand[opt.importer] ?? 0);
        if (grant <= 1e-6) continue;

        remainingDemand[opt.importer] = (remainingDemand[opt.importer] ?? 0) - grant;
        remainingSupply[opt.exporter] = (remainingSupply[opt.exporter] ?? 0) - grant;
        if (opt.route.bypassId) {
          bypassUsed[opt.route.bypassId] = (bypassUsed[opt.route.bypassId] ?? 0) + grant;
        }
        for (const cpId of opt.route.chokepoints) {
          chokepointUsed[cpId] = (chokepointUsed[cpId] ?? 0) + grant;
        }
        allocatedThisIter += grant;

        const k = keyOf(opt);
        const existing = allocMap.get(k);
        if (existing) {
          existing.spotKt += grant;
        } else {
          allocMap.set(k, { opt, contractKt: 0, spotKt: grant });
        }
      }

      if (allocatedThisIter < tol) {
        converged = true;
        break;
      }
    }

    if (!converged) {
      nonConvergences += 1;
    }

    // Materialize BilateralFlows for this commodity
    for (const { opt, contractKt, spotKt } of allocMap.values()) {
      const total = contractKt + spotKt;
      if (total <= 0.01) continue;

      const leakageKt = opt.leakageVia ? total * Math.min(1, opt.sanctionLevel * leakageShare) : 0;

      flows.push({
        exporter: opt.exporter,
        importer: opt.importer,
        commodity: c,
        baselineKt: opt.priorKt,
        allocatedKt: total,
        contractKt,
        spotKt,
        leakageKt,
        viaIntermediary: opt.leakageVia,
        routeId: opt.route.routeId,
        bypassUsedId: opt.route.bypassId,
        landedCostUsdPerTon: opt.landedCost,
        freightUsdPerTon: opt.freight,
        insuranceUsdPerTon: opt.insurance,
        chokepointsTraversed: opt.route.chokepoints,
        provenance: 'gravity_calibrated',
      });

      countryImportsWeekly[opt.importer]![c] += total;
      countryExportsWeekly[opt.exporter]![c] += total;
    }
  }

  // Deterministic ordering for snapshot reproducibility
  flows.sort((a, b) =>
    `${a.commodity}:${a.exporter}:${a.importer}:${a.routeId}`.localeCompare(
      `${b.commodity}:${b.exporter}:${b.importer}:${b.routeId}`,
    ),
  );

  return {
    flows,
    countryImportsWeekly,
    countryExportsWeekly,
    chokepointUtilizationKt: chokepointUsed,
    bypassUtilizationKt: bypassUsed,
    nonConvergences,
  };
}
