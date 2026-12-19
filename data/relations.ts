import type { RelationDataset } from './schemas';

/**
 * Initial dyadic baselines, alliance links, FTAs, and rivalries.
 * Pairs not explicitly listed default to neutral baseline (score = 10, no rivalry, no alliance).
 */
export const M1_RELATIONS_DATASET: RelationDataset = {
  version: '0.1.0-m1',
  source: 'Illustrative geopolitical baselines informed by ATOP alliance data & World Bank WITS RTA/FTA indicators',
  license: 'CC-BY-4.0',
  relations: [
    // Alliances & strong partnerships
    { from: 'USA', to: 'JPN', baseline: 82, allianceStrength: 0.88, fta: true, tariffRate: 0.02 },
    { from: 'JPN', to: 'USA', baseline: 82, allianceStrength: 0.88, fta: true, tariffRate: 0.02 },
    { from: 'USA', to: 'KOR', baseline: 80, allianceStrength: 0.85, fta: true, tariffRate: 0.01 },
    { from: 'KOR', to: 'USA', baseline: 80, allianceStrength: 0.85, fta: true, tariffRate: 0.01 },
    { from: 'USA', to: 'DEU', baseline: 78, allianceStrength: 0.82, tariffRate: 0.03 },
    { from: 'DEU', to: 'USA', baseline: 78, allianceStrength: 0.82, tariffRate: 0.03 },
    { from: 'USA', to: 'SAU', baseline: 52, allianceStrength: 0.45, tariffRate: 0.03 },
    { from: 'SAU', to: 'USA', baseline: 52, allianceStrength: 0.45, tariffRate: 0.03 },
    { from: 'USA', to: 'QAT', baseline: 60, allianceStrength: 0.55, tariffRate: 0.02 },
    { from: 'QAT', to: 'USA', baseline: 60, allianceStrength: 0.55, tariffRate: 0.02 },
    { from: 'USA', to: 'UKR', baseline: 68, allianceStrength: 0.5, tariffRate: 0.02 },
    { from: 'UKR', to: 'USA', baseline: 72, allianceStrength: 0.5, tariffRate: 0.02 },
    { from: 'DEU', to: 'UKR', baseline: 66, allianceStrength: 0.45, fta: true, tariffRate: 0.01 },
    { from: 'UKR', to: 'DEU', baseline: 70, allianceStrength: 0.45, fta: true, tariffRate: 0.01 },
    { from: 'SAU', to: 'ARE', baseline: 68, allianceStrength: 0.62, fta: true, tariffRate: 0.0 },
    { from: 'ARE', to: 'SAU', baseline: 68, allianceStrength: 0.62, fta: true, tariffRate: 0.0 },
    { from: 'CHN', to: 'RUS', baseline: 58, allianceStrength: 0.4, tariffRate: 0.04 },
    { from: 'RUS', to: 'CHN', baseline: 62, allianceStrength: 0.4, tariffRate: 0.04 },
    { from: 'IND', to: 'RUS', baseline: 48, tariffRate: 0.04 },
    { from: 'RUS', to: 'IND', baseline: 50, tariffRate: 0.04 },

    // Rivalries & high-friction dyads
    { from: 'USA', to: 'IRN', baseline: -68, rivalry: true, sanctionLevel: 0.85, tariffRate: 0.25 },
    { from: 'IRN', to: 'USA', baseline: -72, rivalry: true, sanctionLevel: 0.85, tariffRate: 0.25 },
    { from: 'SAU', to: 'IRN', baseline: -32, rivalry: true, tariffRate: 0.12 },
    { from: 'IRN', to: 'SAU', baseline: -35, rivalry: true, tariffRate: 0.12 },
    { from: 'USA', to: 'CHN', baseline: -28, rivalry: true, tariffRate: 0.18 },
    { from: 'CHN', to: 'USA', baseline: -26, rivalry: true, tariffRate: 0.16 },
    { from: 'RUS', to: 'UKR', baseline: -92, rivalry: true, sanctionLevel: 0.95, tariffRate: 0.35 },
    { from: 'UKR', to: 'RUS', baseline: -95, rivalry: true, sanctionLevel: 0.95, tariffRate: 0.35 },
    { from: 'USA', to: 'RUS', baseline: -65, rivalry: true, sanctionLevel: 0.78, tariffRate: 0.25 },
    { from: 'RUS', to: 'USA', baseline: -68, rivalry: true, sanctionLevel: 0.75, tariffRate: 0.25 },
    { from: 'DEU', to: 'RUS', baseline: -58, rivalry: true, sanctionLevel: 0.72, tariffRate: 0.2 },
    { from: 'RUS', to: 'DEU', baseline: -60, rivalry: true, sanctionLevel: 0.7, tariffRate: 0.2 },
    { from: 'JPN', to: 'RUS', baseline: -45, sanctionLevel: 0.55, tariffRate: 0.15 },
    { from: 'RUS', to: 'JPN', baseline: -48, sanctionLevel: 0.5, tariffRate: 0.15 },
    { from: 'CHN', to: 'IND', baseline: -18, rivalry: true, tariffRate: 0.08 },
    { from: 'IND', to: 'CHN', baseline: -20, rivalry: true, tariffRate: 0.1 },
  ],
};
