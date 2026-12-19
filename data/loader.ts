import { M1_COUNTRIES_DATASET } from './countries';
import { CHOKEPOINTS_DATASET } from './chokepoints';
import { M1_RELATIONS_DATASET } from './relations';
import {
  ChokepointDatasetSchema,
  CountryDatasetSchema,
  RelationDatasetSchema,
  ScenarioConfigSchema,
  type ChokepointDataset,
  type CountryDataset,
  type RelationDataset,
} from './schemas';
import type { ScenarioConfig } from '@sim/types';

export function loadCountryDataset(): CountryDataset {
  return CountryDatasetSchema.parse(M1_COUNTRIES_DATASET);
}

export function loadChokepointDataset(): ChokepointDataset {
  return ChokepointDatasetSchema.parse(CHOKEPOINTS_DATASET);
}

export function loadRelationDataset(): RelationDataset {
  return RelationDatasetSchema.parse(M1_RELATIONS_DATASET);
}

export function validateScenario(raw: unknown): ScenarioConfig {
  return ScenarioConfigSchema.parse(raw) as ScenarioConfig;
}
