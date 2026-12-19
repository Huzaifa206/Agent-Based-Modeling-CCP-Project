import type { ChokepointDataset } from './schemas';

/**
 * Core maritime chokepoints & pipeline bypasses.
 * M1 focuses on Strait of Hormuz + Gulf bypass pipelines + fallback routes;
 * remaining global chokepoints are seeded so scenario configs and route logic share stable IDs.
 */
export const CHOKEPOINTS_DATASET: ChokepointDataset = {
  version: '0.1.0-m1',
  source: 'EIA World Oil Transit Chokepoints, UNCTAD Maritime Transport, Natural Earth coordinates',
  license: 'Public Domain / CC-BY-4.0',
  chokepoints: [
    {
      id: 'strait_of_hormuz',
      name: 'Strait of Hormuz',
      type: 'strait',
      coordinates: [56.25, 26.56],
      baseWeeklyCapacityKt: 21000, // ~20-21 mb/d crude + LNG equivalent
      controllerIso3: 'IRN',
    },
    {
      id: 'bab_el_mandeb',
      name: 'Bab el-Mandeb',
      type: 'strait',
      coordinates: [43.33, 12.58],
      baseWeeklyCapacityKt: 12000,
      controllerIso3: null,
    },
    {
      id: 'suez_canal',
      name: 'Suez Canal',
      type: 'canal',
      coordinates: [32.34, 30.58],
      baseWeeklyCapacityKt: 13500,
      controllerIso3: null,
    },
    {
      id: 'strait_of_malacca',
      name: 'Strait of Malacca',
      type: 'strait',
      coordinates: [101.2, 2.5],
      baseWeeklyCapacityKt: 28000,
      controllerIso3: null,
    },
    {
      id: 'taiwan_strait',
      name: 'Taiwan Strait',
      type: 'strait',
      coordinates: [119.5, 24.5],
      baseWeeklyCapacityKt: 18000,
      controllerIso3: 'CHN',
    },
    {
      id: 'panama_canal',
      name: 'Panama Canal',
      type: 'canal',
      coordinates: [-79.68, 9.08],
      baseWeeklyCapacityKt: 9000,
      controllerIso3: 'USA',
    },
    {
      id: 'turkish_straits',
      name: 'Turkish Straits',
      type: 'strait',
      coordinates: [29.06, 41.12],
      baseWeeklyCapacityKt: 8500,
      controllerIso3: null,
    },
    {
      id: 'cape_of_good_hope',
      name: 'Cape of Good Hope',
      type: 'open_sea',
      coordinates: [18.47, -34.36],
      baseWeeklyCapacityKt: 60000,
      controllerIso3: null,
    },
    {
      id: 'danish_straits',
      name: 'Danish Straits',
      type: 'strait',
      coordinates: [11.0, 55.6],
      baseWeeklyCapacityKt: 7500,
      controllerIso3: null,
    },
    {
      id: 'korea_strait',
      name: 'Korea Strait',
      type: 'strait',
      coordinates: [129.3, 34.4],
      baseWeeklyCapacityKt: 16000,
      controllerIso3: 'KOR',
    },
    {
      id: 'lombok_strait',
      name: 'Lombok Strait',
      type: 'open_sea',
      coordinates: [115.73, -8.78],
      baseWeeklyCapacityKt: 35000,
      controllerIso3: null,
    },
    {
      id: 'sunda_strait',
      name: 'Sunda Strait',
      type: 'strait',
      coordinates: [105.78, -5.92],
      baseWeeklyCapacityKt: 14000,
      controllerIso3: null,
    },
  ],
  bypasses: [
    {
      id: 'saudi_east_west_yanbu',
      name: 'Saudi East-West Pipeline (Petroline to Yanbu)',
      ownerIso3: 'SAU',
      bypassesChokepointId: 'strait_of_hormuz',
      originPort: 'Abqaiq',
      destinationCoast: 'Red Sea (Yanbu)',
      commodity: 'crude',
      weeklyCapacityKt: 4770, // ~5.0 mb/d capacity (~4,770 kt/week)
      tariffSurchargePerKt: 8.5,
      operational: true,
      outageRisk: 0.02,
    },
    {
      id: 'uae_habshan_fujairah',
      name: 'UAE Habshan-Fujairah Pipeline (ADCOP)',
      ownerIso3: 'ARE',
      bypassesChokepointId: 'strait_of_hormuz',
      originPort: 'Habshan',
      destinationCoast: 'Gulf of Oman (Fujairah)',
      commodity: 'crude',
      weeklyCapacityKt: 1430, // ~1.5 mb/d capacity (~1,430 kt/week)
      tariffSurchargePerKt: 6.0,
      operational: true,
      outageRisk: 0.015,
    },
  ],
};
