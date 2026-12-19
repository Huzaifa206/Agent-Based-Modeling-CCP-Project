import type { ArchetypeId, CommodityId } from './types';

export interface ParameterEntry<T = number> {
  value: T;
  unit: string;
  source: string;
  status: 'sourced' | 'assumed';
  rationale?: string;
}

export interface CommodityParams {
  referencePriceUsdPerTon: ParameterEntry<number>;
  demandElasticity: ParameterEntry<number>;
  supplyElasticity: ParameterEntry<number>;
  priceInertia: ParameterEntry<number>;
  logitBeta: ParameterEntry<number>;
  longTermContractShare: ParameterEntry<number>;
  baseFreightPer1000KmUsdPerTon: ParameterEntry<number>;
  baseInsuranceRate: ParameterEntry<number>;
  conversionFactorToIndex: ParameterEntry<number>;
  indexLabel: string;
}

export interface SimConfig {
  timeStepDays: ParameterEntry<number>;
  gravity: {
    alphaGdpExporter: ParameterEntry<number>;
    betaGdpImporter: ParameterEntry<number>;
    gammaDistance: ParameterEntry<number>;
    deltaFta: ParameterEntry<number>;
    deltaBorder: ParameterEntry<number>;
    deltaLang: ParameterEntry<number>;
  };
  solver: {
    maxIterations: ParameterEntry<number>;
    convergenceToleranceKt: ParameterEntry<number>;
    sanctionLeakageShare: ParameterEntry<number>;
    sanctionLeakageSurchargeUsdPerTon: ParameterEntry<number>;
    riskPremiumPerHostilityPoint: ParameterEntry<number>;
    contractBreakSanctionThreshold: ParameterEntry<number>;
    detourFreightMultiplierPer1000Km: ParameterEntry<number>;
  };
  relations: {
    baselineDriftRate: ParameterEntry<number>;
    singleIncidentGrievanceDecay: ParameterEntry<number>;
    repeatedGrievanceDecay: ParameterEntry<number>;
    allianceActivationThreshold: ParameterEntry<number>;
    mediationSuccessBaseProb: ParameterEntry<number>;
  };
  decisions: {
    softmaxTemperature: ParameterEntry<number>;
    noiseStdDev: ParameterEntry<number>;
    stockpileLowCoverDays: ParameterEntry<number>;
    stockpileTargetCoverDays: ParameterEntry<number>;
    stockpileMaxWeeklyReleaseFrac: ParameterEntry<number>;
  };
  commodities: Record<CommodityId, CommodityParams>;
  archetypeWeights: Record<
    ArchetypeId,
    {
      wSecurity: number;
      wEcon: number;
      wCost: number;
      wStab: number;
      wAlliance: number;
    }
  >;
}

export const DEFAULT_SIM_CONFIG: SimConfig = {
  timeStepDays: {
    value: 7,
    unit: 'days/tick',
    source: 'GEOSIM Design Spec Section 8',
    status: 'assumed',
    rationale: 'Weekly ticks balance shipping transit dynamics and diplomatic cadence.',
  },
  gravity: {
    alphaGdpExporter: {
      value: 0.85,
      unit: 'dimensionless',
      source: 'Head & Mayer (2014) Gravity Equations, Handbook of International Economics Vol. 4',
      status: 'sourced',
    },
    betaGdpImporter: {
      value: 0.82,
      unit: 'dimensionless',
      source: 'Head & Mayer (2014) Gravity Equations, Handbook of International Economics Vol. 4',
      status: 'sourced',
    },
    gammaDistance: {
      value: 0.92,
      unit: 'dimensionless',
      source: 'Disdier & Head (2008) Review of Economics and Statistics (mean ~0.9)',
      status: 'sourced',
    },
    deltaFta: {
      value: 0.48,
      unit: 'log-points',
      source: 'Baier & Bergstrand (2007) Journal of International Economics',
      status: 'sourced',
    },
    deltaBorder: {
      value: 0.55,
      unit: 'log-points',
      source: 'Head & Mayer (2014) meta-analysis contiguity coefficient',
      status: 'sourced',
    },
    deltaLang: {
      value: 0.35,
      unit: 'log-points',
      source: 'Head & Mayer (2014) common language coefficient',
      status: 'sourced',
    },
  },
  solver: {
    maxIterations: {
      value: 15,
      unit: 'iterations',
      source: 'Numerical allocation convergence cap',
      status: 'assumed',
      rationale: 'Sufficient for >99% mass allocation under capacity redistribution.',
    },
    convergenceToleranceKt: {
      value: 0.5,
      unit: 'kt/week',
      source: 'Numerical residual threshold',
      status: 'assumed',
    },
    sanctionLeakageShare: {
      value: 0.35,
      unit: 'fraction',
      source: 'Assumed transshipment/dark-fleet leakage elasticity',
      status: 'assumed',
      rationale: 'Reflects partial evasion of unilateral sanctions via third-party hubs.',
    },
    sanctionLeakageSurchargeUsdPerTon: {
      value: 45,
      unit: 'USD/ton',
      source: 'Assumed ship-to-ship transfer and shadow fleet premium',
      status: 'assumed',
    },
    riskPremiumPerHostilityPoint: {
      value: 0.35,
      unit: 'USD/ton per relation point below 0',
      source: 'Assumed political risk spread',
      status: 'assumed',
    },
    contractBreakSanctionThreshold: {
      value: 0.7,
      unit: 'sanction level (0..1)',
      source: 'GEOSIM Spec Section 9.3',
      status: 'assumed',
      rationale: 'Long-term LNG/pipeline contracts break only under severe sanction/embargo.',
    },
    detourFreightMultiplierPer1000Km: {
      value: 0.12,
      unit: 'dimensionless',
      source: 'UNCTAD Review of Maritime Transport fleet-absorption proxy',
      status: 'assumed',
    },
  },
  relations: {
    baselineDriftRate: {
      value: 0.03,
      unit: 'fraction/week',
      source: 'Assumed slow mean-reversion rate toward dyadic baseline',
      status: 'assumed',
    },
    singleIncidentGrievanceDecay: {
      value: 0.015,
      unit: 'fraction/week',
      source: 'Assumed slower decay for acute shocks (Section 7)',
      status: 'assumed',
    },
    repeatedGrievanceDecay: {
      value: 0.045,
      unit: 'fraction/week',
      source: 'Assumed faster adaptation decay for chronic friction (Section 7)',
      status: 'assumed',
    },
    allianceActivationThreshold: {
      value: 0.6,
      unit: 'alliance strength (0..1)',
      source: 'GEOSIM Spec Section 7',
      status: 'assumed',
    },
    mediationSuccessBaseProb: {
      value: 0.35,
      unit: 'probability',
      source: 'Assumed baseline mediation efficacy scaled by trust & influence',
      status: 'assumed',
    },
  },
  decisions: {
    softmaxTemperature: {
      value: 1.2,
      unit: 'utility units',
      source: 'Quantal response equilibrium convention',
      status: 'assumed',
    },
    noiseStdDev: {
      value: 0.15,
      unit: 'utility units',
      source: 'Assumed decision noise',
      status: 'assumed',
    },
    stockpileLowCoverDays: {
      value: 30,
      unit: 'days',
      source: 'IEA 90-day / critical 30-day emergency threshold reference',
      status: 'sourced',
    },
    stockpileTargetCoverDays: {
      value: 90,
      unit: 'days',
      source: 'IEA Strategic Petroleum Reserve 90-day net import standard',
      status: 'sourced',
    },
    stockpileMaxWeeklyReleaseFrac: {
      value: 0.12,
      unit: 'fraction/week',
      source: 'Assumed maximum drawdown rate per week from strategic reserves',
      status: 'assumed',
    },
  },
  commodities: {
    crude: {
      referencePriceUsdPerTon: {
        value: 550, // ~75 USD/bbl * 7.33 bbl/ton
        unit: 'USD/ton',
        source: 'EIA Brent Crude ~$75/bbl baseline (7.33 bbl/metric ton)',
        status: 'sourced',
      },
      demandElasticity: {
        value: -0.07,
        unit: 'elasticity',
        source: 'Caldara, Cavallo & Iacoviello (2019) / Kilian (2022) short-run crude demand elasticity',
        status: 'sourced',
      },
      supplyElasticity: {
        value: 0.05,
        unit: 'elasticity',
        source: 'Caldara et al. (2019) short-run non-OPEC/global supply elasticity',
        status: 'sourced',
      },
      priceInertia: {
        value: 0.45,
        unit: 'fraction/week',
        source: 'Assumed weekly market clearing speed',
        status: 'assumed',
      },
      logitBeta: {
        value: 0.012,
        unit: '1/(USD/ton)',
        source: 'Assumed Armington-logit supplier substitution sensitivity for crude',
        status: 'assumed',
      },
      longTermContractShare: {
        value: 0.25,
        unit: 'fraction',
        source: 'Assumed term-contract share for crude cargoes',
        status: 'assumed',
      },
      baseFreightPer1000KmUsdPerTon: {
        value: 3.2,
        unit: 'USD/ton per 1000km',
        source: 'UNCTAD Maritime Transport VLCC freight proxy',
        status: 'assumed',
      },
      baseInsuranceRate: {
        value: 0.0025,
        unit: 'fraction of cargo value',
        source: 'Joint War Committee baseline marine hull/cargo insurance proxy',
        status: 'assumed',
      },
      conversionFactorToIndex: {
        value: 1 / 7.33,
        unit: 'bbl/ton inverse ($/bbl = $/ton / 7.33)',
        source: 'BP Statistical Review / EIA crude conversion factor',
        status: 'sourced',
      },
      indexLabel: '$/bbl (Brent proxy)',
    },
    lng: {
      referencePriceUsdPerTon: {
        value: 624, // ~12 USD/MMBtu * 52 MMBtu/ton
        unit: 'USD/ton',
        source: 'EIA / GIIGNL JKM ~$12/MMBtu baseline (52 MMBtu/ton LNG)',
        status: 'sourced',
      },
      demandElasticity: {
        value: -0.1,
        unit: 'elasticity',
        source: 'IEA Global Gas Security Review short-run gas demand elasticity proxy',
        status: 'sourced',
      },
      supplyElasticity: {
        value: 0.04,
        unit: 'elasticity',
        source: 'Assumed liquefaction-constrained short-run LNG supply elasticity',
        status: 'assumed',
      },
      priceInertia: {
        value: 0.4,
        unit: 'fraction/week',
        source: 'Assumed weekly LNG spot adjustment speed',
        status: 'assumed',
      },
      logitBeta: {
        value: 0.009,
        unit: '1/(USD/ton)',
        source: 'Assumed LNG spot supplier substitution sensitivity',
        status: 'assumed',
      },
      longTermContractShare: {
        value: 0.65,
        unit: 'fraction',
        source: 'GIIGNL Annual Report (~65-70% LNG traded under long-term contracts)',
        status: 'sourced',
      },
      baseFreightPer1000KmUsdPerTon: {
        value: 5.5,
        unit: 'USD/ton per 1000km',
        source: 'Cryogenic LNG carrier charter proxy',
        status: 'assumed',
      },
      baseInsuranceRate: {
        value: 0.003,
        unit: 'fraction of cargo value',
        source: 'Assumed baseline marine LNG cargo insurance',
        status: 'assumed',
      },
      conversionFactorToIndex: {
        value: 1 / 52,
        unit: 'MMBtu/ton inverse ($/MMBtu = $/ton / 52)',
        source: 'GIIGNL standard LNG energy conversion',
        status: 'sourced',
      },
      indexLabel: '$/MMBtu (JKM proxy)',
    },
    grain: {
      referencePriceUsdPerTon: {
        value: 245,
        unit: 'USD/ton',
        source: 'UN FAO / IGC benchmark milling wheat export price proxy',
        status: 'sourced',
      },
      demandElasticity: {
        value: -0.14,
        unit: 'elasticity',
        source: 'USDA / Roberts & Schlenker (2013) AER global caloric grain demand elasticity',
        status: 'sourced',
      },
      supplyElasticity: {
        value: 0.03,
        unit: 'elasticity',
        source: 'Roberts & Schlenker (2013) short-run harvest/inventory supply elasticity',
        status: 'sourced',
      },
      priceInertia: {
        value: 0.35,
        unit: 'fraction/week',
        source: 'Assumed weekly grain futures transmission speed',
        status: 'assumed',
      },
      logitBeta: {
        value: 0.015,
        unit: '1/(USD/ton)',
        source: 'Assumed grain origin substitution sensitivity',
        status: 'assumed',
      },
      longTermContractShare: {
        value: 0.15,
        unit: 'fraction',
        source: 'Assumed state-to-state grain tender share',
        status: 'assumed',
      },
      baseFreightPer1000KmUsdPerTon: {
        value: 2.8,
        unit: 'USD/ton per 1000km',
        source: 'IGC Panamax dry-bulk grain freight proxy',
        status: 'assumed',
      },
      baseInsuranceRate: {
        value: 0.002,
        unit: 'fraction of cargo value',
        source: 'Assumed baseline dry bulk marine insurance',
        status: 'assumed',
      },
      conversionFactorToIndex: {
        value: 1,
        unit: 'USD/ton',
        source: 'UN FAO / IGC wheat index unit',
        status: 'sourced',
      },
      indexLabel: '$/t (Wheat proxy)',
    },
    natural_gas: {
      referencePriceUsdPerTon: {
        value: 468, // ~9 USD/MMBtu * 52 MMBtu/ton
        unit: 'USD/ton',
        source: 'IEA / TTF regional pipeline natural gas proxy (~$9/MMBtu)',
        status: 'sourced',
      },
      demandElasticity: {
        value: -0.11,
        unit: 'elasticity',
        source: 'IEA Global Gas Security Review short-run gas demand elasticity',
        status: 'sourced',
      },
      supplyElasticity: {
        value: 0.04,
        unit: 'elasticity',
        source: 'Assumed pipeline-constrained short-run gas supply elasticity',
        status: 'assumed',
      },
      priceInertia: {
        value: 0.38,
        unit: 'fraction/week',
        source: 'Assumed weekly gas hub adjustment speed',
        status: 'assumed',
      },
      logitBeta: {
        value: 0.008,
        unit: '1/(USD/ton)',
        source: 'Assumed natural gas supplier substitution sensitivity',
        status: 'assumed',
      },
      longTermContractShare: {
        value: 0.7,
        unit: 'fraction',
        source: 'IEA pipeline contract share proxy',
        status: 'sourced',
      },
      baseFreightPer1000KmUsdPerTon: {
        value: 4.5,
        unit: 'USD/ton per 1000km',
        source: 'Pipeline tariff & compression transport proxy',
        status: 'assumed',
      },
      baseInsuranceRate: {
        value: 0.0025,
        unit: 'fraction of cargo value',
        source: 'Assumed pipeline/transit risk insurance',
        status: 'assumed',
      },
      conversionFactorToIndex: {
        value: 1 / 52,
        unit: 'MMBtu/ton inverse',
        source: 'Standard gas energy conversion',
        status: 'sourced',
      },
      indexLabel: '$/MMBtu (TTF proxy)',
    },
    fertilizer: {
      referencePriceUsdPerTon: {
        value: 380,
        unit: 'USD/ton',
        source: 'World Bank Commodity Markets Urea/DAP benchmark proxy',
        status: 'sourced',
      },
      demandElasticity: {
        value: -0.16,
        unit: 'elasticity',
        source: 'USDA / IFPRI short-run agricultural fertilizer demand elasticity',
        status: 'sourced',
      },
      supplyElasticity: {
        value: 0.06,
        unit: 'elasticity',
        source: 'Assumed Haber-Bosch synthesis capacity elasticity',
        status: 'assumed',
      },
      priceInertia: {
        value: 0.35,
        unit: 'fraction/week',
        source: 'Assumed weekly fertilizer spot price adjustment',
        status: 'assumed',
      },
      logitBeta: {
        value: 0.012,
        unit: '1/(USD/ton)',
        source: 'Assumed fertilizer supplier substitution sensitivity',
        status: 'assumed',
      },
      longTermContractShare: {
        value: 0.25,
        unit: 'fraction',
        source: 'Assumed seasonal agricultural contract share',
        status: 'assumed',
      },
      baseFreightPer1000KmUsdPerTon: {
        value: 3.0,
        unit: 'USD/ton per 1000km',
        source: 'Dry bulk carrier freight proxy',
        status: 'assumed',
      },
      baseInsuranceRate: {
        value: 0.002,
        unit: 'fraction of cargo value',
        source: 'Assumed dry bulk cargo insurance',
        status: 'assumed',
      },
      conversionFactorToIndex: {
        value: 1,
        unit: 'USD/ton',
        source: 'World Bank Urea/DAP index unit',
        status: 'sourced',
      },
      indexLabel: '$/t (Fertilizer proxy)',
    },
    semiconductors: {
      referencePriceUsdPerTon: {
        value: 48000,
        unit: 'USD/ton',
        source: 'UN Comtrade HS8542 high-value-density semiconductor trade proxy',
        status: 'assumed',
      },
      demandElasticity: {
        value: -0.08,
        unit: 'elasticity',
        source: 'Assumed inelastic short-run fab/industrial semiconductor demand',
        status: 'assumed',
      },
      supplyElasticity: {
        value: 0.02,
        unit: 'elasticity',
        source: 'Assumed fab-capacity-constrained short-run supply elasticity',
        status: 'assumed',
      },
      priceInertia: {
        value: 0.3,
        unit: 'fraction/week',
        source: 'Assumed semiconductor contract/spot adjustment speed',
        status: 'assumed',
      },
      logitBeta: {
        value: 0.0005,
        unit: '1/(USD/ton)',
        source: 'Assumed high-value-density substitution sensitivity',
        status: 'assumed',
      },
      longTermContractShare: {
        value: 0.55,
        unit: 'fraction',
        source: 'Assumed foundry wafer-allocation contract share',
        status: 'assumed',
      },
      baseFreightPer1000KmUsdPerTon: {
        value: 18.0,
        unit: 'USD/ton per 1000km',
        source: 'Air-freight & high-security container proxy',
        status: 'assumed',
      },
      baseInsuranceRate: {
        value: 0.004,
        unit: 'fraction of cargo value',
        source: 'Assumed high-value cargo marine/air insurance',
        status: 'assumed',
      },
      conversionFactorToIndex: {
        value: 1 / 480,
        unit: 'Index base 100',
        source: 'Normalized semiconductor price index (base = 100)',
        status: 'assumed',
      },
      indexLabel: 'Idx (Chip proxy)',
    },
  },
  archetypeWeights: {
    HegemonSeeking: { wSecurity: 1.4, wEcon: 1.0, wCost: 0.7, wStab: 0.8, wAlliance: 1.3 },
    Revisionist: { wSecurity: 1.5, wEcon: 0.7, wCost: 0.5, wStab: 0.6, wAlliance: 0.8 },
    StatusQuoDefender: { wSecurity: 1.1, wEcon: 1.2, wCost: 1.1, wStab: 1.2, wAlliance: 1.4 },
    NeutralTrader: { wSecurity: 0.5, wEcon: 1.6, wCost: 1.5, wStab: 1.1, wAlliance: 0.4 },
    Isolationist: { wSecurity: 0.8, wEcon: 0.7, wCost: 1.4, wStab: 1.5, wAlliance: 0.3 },
    HawkishHostile: { wSecurity: 1.7, wEcon: 0.5, wCost: 0.4, wStab: 0.5, wAlliance: 0.9 },
    Dove: { wSecurity: 0.6, wEcon: 1.1, wCost: 1.3, wStab: 1.5, wAlliance: 1.1 },
    ExportPragmatist: { wSecurity: 0.7, wEcon: 1.7, wCost: 1.3, wStab: 1.2, wAlliance: 0.7 },
  },
};
