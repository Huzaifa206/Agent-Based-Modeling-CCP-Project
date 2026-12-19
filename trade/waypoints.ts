import type { BilateralFlow } from '@sim/types';

export interface RouteWaypoint {
  lon: number;
  lat: number;
  isPipeline?: boolean;
}

/** Primary maritime port coordinates for each simulated country */
export const COUNTRY_PORT_COORDS: Record<string, [number, number]> = {
  USA: [-94.8, 29.3],   // Houston / Sabine Pass Gulf Coast
  CHN: [121.8, 30.8],   // Shanghai / Ningbo
  SAU: [50.15, 26.65],  // Ras Tanura (Persian Gulf)
  ARE: [55.05, 25.02],  // Jebel Ali (Persian Gulf)
  QAT: [51.55, 25.92],  // Ras Laffan
  IRN: [56.28, 27.15],  // Bandar Abbas
  JPN: [139.8, 35.4],   // Yokohama / Tokyo Bay
  KOR: [129.05, 35.08], // Busan
  IND: [72.8, 18.9],    // Mumbai / JNPT
  DEU: [8.55, 53.55],   // Wilhelmshaven / Hamburg
  GBR: [-1.4, 50.85],   // Southampton / Fawley
  RUS: [37.75, 44.72],  // Novorossiysk (Black Sea) / Baltic alt
  UKR: [30.75, 46.48],  // Odesa (Black Sea)
};

export const BYPASS_TERMINALS: Record<string, { origin: [number, number]; dest: [number, number] }> = {
  saudi_east_west_yanbu: {
    origin: [49.65, 25.92], // Abqaiq
    dest: [38.05, 24.08],   // Yanbu (Red Sea)
  },
  uae_habshan_fujairah: {
    origin: [53.62, 23.85], // Habshan
    dest: [56.36, 25.12],   // Fujairah (Gulf of Oman)
  },
};

const NODE_COORDS: Record<string, [number, number]> = {
  strait_of_hormuz: [56.45, 26.52],
  gulf_of_oman: [59.5, 24.2],
  arabian_sea: [64.5, 16.5],
  bab_el_mandeb: [43.33, 12.58],
  red_sea_mid: [38.5, 20.5],
  suez_canal: [32.34, 30.58],
  med_east: [26.0, 34.5],
  med_west: [11.5, 37.2],
  gibraltar: [-5.6, 35.95],
  biscay: [-8.5, 45.5],
  english_channel: [-1.5, 50.1],
  danish_straits: [11.0, 55.6],
  cape_of_good_hope: [18.47, -34.85],
  west_africa: [-17.8, 14.5],
  east_africa: [43.0, -8.0],
  indian_ocean_south: [62.0, -18.0],
  sri_lanka: [80.2, 5.4],
  strait_of_malacca: [101.2, 2.5],
  singapore: [104.2, 1.2],
  south_china_sea: [114.5, 14.5],
  taiwan_strait: [119.5, 24.5],
  korea_strait: [129.3, 34.4],
  turkish_straits: [29.06, 41.12],
  aegean: [24.8, 37.2],
  panama_canal: [-79.68, 9.08],
  caribbean: [-74.0, 15.0],
  pacific_east: [-110.0, 16.0],
  pacific_mid: [-165.0, 26.0],
  cape_horn: [-67.2, -56.2],
  north_atlantic: [-45.0, 38.0],
};

function pt(id: string): RouteWaypoint {
  const c = NODE_COORDS[id]!;
  return { lon: c[0], lat: c[1] };
}

/**
 * Generates an ordered maritime/pipeline waypoint path for a bilateral flow,
 * keeping vessels on oceanic corridors and visually reflecting bypass/Cape detours.
 */
export function buildFlowWaypoints(flow: BilateralFlow): RouteWaypoint[] {
  const start = COUNTRY_PORT_COORDS[flow.exporter];
  const end = COUNTRY_PORT_COORDS[flow.importer];
  if (!start || !end) return [];

  const waypoints: RouteWaypoint[] = [{ lon: start[0], lat: start[1] }];
  const cps = new Set(flow.chokepointsTraversed);

  // Check pipeline bypass start
  if (flow.bypassUsedId && BYPASS_TERMINALS[flow.bypassUsedId]) {
    const bp = BYPASS_TERMINALS[flow.bypassUsedId]!;
    waypoints.push({ lon: bp.origin[0], lat: bp.origin[1], isPipeline: true });
    waypoints.push({ lon: bp.dest[0], lat: bp.dest[1], isPipeline: true });
  } else if (cps.has('strait_of_hormuz')) {
    waypoints.push(pt('strait_of_hormuz'), pt('gulf_of_oman'));
  }

  // Black Sea exit
  if (cps.has('turkish_straits')) {
    waypoints.push(pt('turkish_straits'), pt('aegean'));
  }

  // Cape of Good Hope detour
  if (cps.has('cape_of_good_hope')) {
    const goingWestToEast =
      flow.exporter === 'DEU' ||
      flow.exporter === 'GBR' ||
      flow.exporter === 'USA' ||
      flow.exporter === 'UKR';
    if (goingWestToEast) {
      if (flow.exporter === 'DEU' || flow.exporter === 'GBR') {
        waypoints.push(pt('english_channel'), pt('biscay'));
      }
      waypoints.push(pt('west_africa'), pt('cape_of_good_hope'), pt('indian_ocean_south'), pt('sri_lanka'));
    } else {
      // Gulf / East to Europe/Americas via Cape
      if (flow.bypassUsedId === 'saudi_east_west_yanbu') {
        waypoints.push(pt('red_sea_mid'), pt('bab_el_mandeb'));
      } else {
        waypoints.push(pt('arabian_sea'));
      }
      waypoints.push(pt('east_africa'), pt('cape_of_good_hope'), pt('west_africa'));
      if (flow.importer === 'DEU' || flow.importer === 'GBR') {
        waypoints.push(pt('biscay'), pt('english_channel'));
      } else {
        waypoints.push(pt('north_atlantic'));
      }
    }
  } else {
    // Red Sea / Suez sequence
    const eastbound =
      flow.exporter === 'USA' ||
      flow.exporter === 'DEU' ||
      flow.exporter === 'GBR' ||
      flow.exporter === 'UKR' ||
      flow.exporter === 'RUS';

    if (cps.has('suez_canal') && cps.has('bab_el_mandeb')) {
      if (eastbound) {
        if (flow.exporter === 'DEU' || flow.exporter === 'GBR') {
          waypoints.push(pt('english_channel'), pt('biscay'), pt('gibraltar'));
        } else if (flow.exporter === 'USA') {
          waypoints.push(pt('north_atlantic'), pt('gibraltar'));
        }
        waypoints.push(pt('med_west'), pt('med_east'), pt('suez_canal'), pt('red_sea_mid'), pt('bab_el_mandeb'), pt('arabian_sea'));
      } else {
        waypoints.push(pt('arabian_sea'), pt('bab_el_mandeb'), pt('red_sea_mid'), pt('suez_canal'), pt('med_east'), pt('med_west'), pt('gibraltar'));
        if (flow.importer === 'DEU' || flow.importer === 'GBR') {
          waypoints.push(pt('biscay'), pt('english_channel'));
        } else {
          waypoints.push(pt('north_atlantic'));
        }
      }
    } else if (cps.has('suez_canal') && flow.bypassUsedId === 'saudi_east_west_yanbu') {
      // Yanbu is north of Bab el-Mandeb
      waypoints.push(pt('suez_canal'), pt('med_east'), pt('med_west'), pt('gibraltar'));
      if (flow.importer === 'DEU' || flow.importer === 'GBR') {
        waypoints.push(pt('biscay'), pt('english_channel'));
      } else {
        waypoints.push(pt('north_atlantic'));
      }
    } else if (cps.has('bab_el_mandeb') && flow.bypassUsedId === 'saudi_east_west_yanbu') {
      waypoints.push(pt('red_sea_mid'), pt('bab_el_mandeb'), pt('arabian_sea'));
    }
  }

  // Indian Ocean -> East Asia via Malacca
  if (cps.has('strait_of_malacca')) {
    if (!cps.has('cape_of_good_hope')) {
      waypoints.push(pt('arabian_sea'), pt('sri_lanka'));
    }
    waypoints.push(pt('strait_of_malacca'), pt('singapore'), pt('south_china_sea'));
    if (flow.importer === 'JPN' || flow.importer === 'KOR') {
      waypoints.push(pt('taiwan_strait'));
    }
  }

  // Panama / Trans-Pacific
  if (cps.has('panama_canal')) {
    waypoints.push(pt('caribbean'), pt('panama_canal'), pt('pacific_east'), pt('pacific_mid'));
  } else if (flow.routeId.endsWith('-pacific')) {
    waypoints.push(pt('caribbean'), pt('cape_horn'), pt('pacific_mid'));
  }

  if (cps.has('korea_strait')) {
    waypoints.push(pt('korea_strait'));
  }

  if (cps.has('danish_straits')) {
    waypoints.push(pt('danish_straits'));
  }

  waypoints.push({ lon: end[0], lat: end[1] });
  return waypoints;
}
