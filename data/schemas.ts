import { z } from 'zod';

export const CommodityIdSchema = z.enum([
  'crude',
  'lng',
  'grain',
  'natural_gas',
  'fertilizer',
  'semiconductors',
]);

export const ArchetypeIdSchema = z.enum([
  'HegemonSeeking',
  'Revisionist',
  'StatusQuoDefender',
  'NeutralTrader',
  'Isolationist',
  'HawkishHostile',
  'Dove',
  'ExportPragmatist',
]);

export const ChokepointStatusSchema = z.enum(['open', 'harassed', 'restricted', 'closed']);

export const DatasetMetadataSchema = z.object({
  version: z.string(),
  source: z.string(),
  license: z.string(),
});

export const CountryRecordSchema = z.object({
  iso3: z.string().length(3),
  name: z.string().min(1),
  capital: z.string().optional(),
  centroid: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  region: z.string(),
  archetype: ArchetypeIdSchema,
  illustrative: z.boolean(),
  gdpUsdBillions: z.number().positive(),
  gdpGrowthAnnual: z.number().optional(),
  debtToGdp: z.number().nonnegative().optional(),
  fxReservesUsdBillions: z.number().nonnegative().optional(),
  unemploymentRate: z.number().min(0).max(1).optional(),
  defenseExpenditureUsdB: z.number().nonnegative().optional(),
  populationMillions: z.number().positive(),
  sectorShares: z.object({
    agriculture: z.number().min(0).max(1),
    industry: z.number().min(0).max(1),
    services: z.number().min(0).max(1),
  }),
  currencyPressure: z.number().min(0).max(1),
  fiscalBuffer: z.number().min(0).max(1),
  inflationRate: z.number().min(-0.1).max(2),
  stockpiles: z.object({
    crude: z.number().nonnegative(),
    lng: z.number().nonnegative(),
    grain: z.number().nonnegative(),
    natural_gas: z.number().nonnegative().optional(),
    fertilizer: z.number().nonnegative().optional(),
    semiconductors: z.number().nonnegative().optional(),
  }),
  stockpileCapacity: z.object({
    crude: z.number().positive(),
    lng: z.number().positive(),
    grain: z.number().positive(),
    natural_gas: z.number().positive().optional(),
    fertilizer: z.number().positive().optional(),
    semiconductors: z.number().positive().optional(),
  }),
  productionWeekly: z.object({
    crude: z.number().nonnegative(),
    lng: z.number().nonnegative(),
    grain: z.number().nonnegative(),
    natural_gas: z.number().nonnegative().optional(),
    fertilizer: z.number().nonnegative().optional(),
    semiconductors: z.number().nonnegative().optional(),
  }),
  baselineDemandWeekly: z.object({
    crude: z.number().nonnegative(),
    lng: z.number().nonnegative(),
    grain: z.number().nonnegative(),
    natural_gas: z.number().nonnegative().optional(),
    fertilizer: z.number().nonnegative().optional(),
    semiconductors: z.number().nonnegative().optional(),
  }),
  refiningCapacityWeekly: z.number().nonnegative(),
  fertilizerDependence: z.number().min(0).max(1),
  foodImportShare: z.number().min(0).max(1),
  semiconductorDependence: z.number().min(0).max(1),
  manufacturingExportShare: z.number().min(0).max(1),
  military: z.object({
    air: z.number().min(0).max(100),
    naval: z.number().min(0).max(100),
    land: z.number().min(0).max(100),
    counterCapability: z.object({
      strait: z.number().min(0).max(1),
      canal: z.number().min(0).max(1),
      open_sea: z.number().min(0).max(1),
    }),
  }),
  stability: z.number().min(0).max(100),
  controls: z.array(
    z.object({
      chokepointId: z.string(),
      controlStrength: z.number().min(0).max(1),
    }),
  ),
  languages: z.array(z.string()),
  borders: z.array(z.string()),
});

export const CountryDatasetSchema = DatasetMetadataSchema.extend({
  countries: z.array(CountryRecordSchema).min(1),
});

export const ChokepointRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['strait', 'canal', 'open_sea']),
  coordinates: z.tuple([z.number(), z.number()]),
  baseWeeklyCapacityKt: z.number().positive(),
  controllerIso3: z.string().length(3).nullable(),
});

export const PipelineBypassRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerIso3: z.string().length(3),
  bypassesChokepointId: z.string(),
  originPort: z.string(),
  destinationCoast: z.string(),
  commodity: CommodityIdSchema,
  weeklyCapacityKt: z.number().positive(),
  tariffSurchargePerKt: z.number().nonnegative(),
  operational: z.boolean(),
  outageRisk: z.number().min(0).max(1),
});

export const ChokepointDatasetSchema = DatasetMetadataSchema.extend({
  chokepoints: z.array(ChokepointRecordSchema),
  bypasses: z.array(PipelineBypassRecordSchema),
});

export const RelationSeedRecordSchema = z.object({
  from: z.string().length(3),
  to: z.string().length(3),
  baseline: z.number().min(-100).max(100),
  rivalry: z.boolean().optional(),
  allianceStrength: z.number().min(0).max(1).optional(),
  fta: z.boolean().optional(),
  tariffRate: z.number().min(0).max(1).optional(),
  sanctionLevel: z.number().min(0).max(1).optional(),
});

export const RelationDatasetSchema = DatasetMetadataSchema.extend({
  relations: z.array(RelationSeedRecordSchema),
});

export const ScenarioConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  seed: z.union([z.number(), z.string()]),
  startDate: z.string(),
  enabledCountries: z.array(z.string().length(3)).min(2),
  initialRelationOverrides: z
    .array(
      z.object({
        from: z.string().length(3),
        to: z.string().length(3),
        score: z.number().min(-100).max(100).optional(),
        rivalry: z.boolean().optional(),
        allianceStrength: z.number().min(0).max(1).optional(),
        sanctionLevel: z.number().min(0).max(1).optional(),
        tariffRate: z.number().min(0).max(1).optional(),
        fta: z.boolean().optional(),
      }),
    )
    .default([]),
  chokepointStates: z
    .record(
      z.string(),
      z.object({
        status: ChokepointStatusSchema,
        capacityFraction: z.number().min(0).max(1).optional(),
        riskIndex: z.number().min(0).max(1).optional(),
      }),
    )
    .default({}),
  tradePolicyOverrides: z
    .array(
      z.object({
        from: z.string().length(3),
        to: z.string().length(3),
        commodity: CommodityIdSchema.optional(),
        sanctionLevel: z.number().min(0).max(1).optional(),
        tariffRate: z.number().min(0).max(1).optional(),
      }),
    )
    .default([]),
  shockSchedule: z
    .array(
      z.object({
        tick: z.number().int().nonnegative(),
        type: z.enum(['chokepoint_status', 'sanction', 'tariff', 'supply_disruption', 'environmental', 'demand_surge']),
        targetId: z.string(),
        value: z.union([z.string(), z.number()]),
        description: z.string(),
      }),
    )
    .default([]),
});

export type CountryDataset = z.infer<typeof CountryDatasetSchema>;
export type CountryRecord = z.infer<typeof CountryRecordSchema>;
export type ChokepointDataset = z.infer<typeof ChokepointDatasetSchema>;
export type RelationDataset = z.infer<typeof RelationDatasetSchema>;
