import type { CommodityId, CountryState, PipelineBypass } from '@sim/types';
import { greatCircleKm } from './gravity';

export interface CandidateRoute {
  routeId: string;
  label: string;
  chokepoints: string[];
  distanceKm: number;
  bypassId: string | null;
  isDetour: boolean;
}

const GULF_INSIDE_HORMUZ = new Set(['SAU', 'ARE', 'QAT', 'IRN']);
const EAST_ASIA = new Set(['CHN', 'JPN', 'KOR']);
const EUROPE = new Set(['DEU', 'GBR', 'UKR']);
const BLACK_SEA = new Set(['UKR']);
const AMERICAS = new Set(['USA']);

/**
 * Generates candidate maritime and pipeline-bypass routes between exporter and importer.
 * Each candidate lists the chokepoints traversed, distance in km, and optional pipeline bypass.
 */
export function getCandidateRoutes(
  exporter: CountryState,
  importer: CountryState,
  commodity: CommodityId,
  bypasses: Record<string, PipelineBypass>,
): CandidateRoute[] {
  const directDist = greatCircleKm(exporter.centroid, importer.centroid);
  const expIso = exporter.iso3;
  const impIso = importer.iso3;
  const routes: CandidateRoute[] = [];

  const expInGulf = GULF_INSIDE_HORMUZ.has(expIso);
  const impInGulf = GULF_INSIDE_HORMUZ.has(impIso);
  const expInEastAsia = EAST_ASIA.has(expIso);
  const impInEastAsia = EAST_ASIA.has(impIso);
  const expInEurope = EUROPE.has(expIso);
  const impInEurope = EUROPE.has(impIso);

  // 1. Primary sea / overland route
  const primaryChokepoints: string[] = [];

  if (expInGulf && !impInGulf) {
    primaryChokepoints.push('strait_of_hormuz');
    if (impInEastAsia) {
      primaryChokepoints.push('strait_of_malacca');
      if (impIso === 'JPN' || impIso === 'KOR') {
        primaryChokepoints.push('korea_strait');
      }
    } else if (impInEurope || AMERICAS.has(impIso)) {
      primaryChokepoints.push('bab_el_mandeb', 'suez_canal');
    }
  } else if (expIso === 'RUS') {
    if (impInEastAsia) {
      if (impIso === 'JPN' || impIso === 'KOR') {
        primaryChokepoints.push('korea_strait');
      }
    } else if (impInEurope) {
      primaryChokepoints.push('danish_straits');
    } else if (impIso === 'IND') {
      primaryChokepoints.push('danish_straits', 'suez_canal', 'bab_el_mandeb');
    } else if (impInGulf) {
      primaryChokepoints.push('turkish_straits', 'suez_canal', 'bab_el_mandeb', 'strait_of_hormuz');
    }
  } else if (BLACK_SEA.has(expIso)) {
    if (!impInEurope) {
      primaryChokepoints.push('turkish_straits');
      if (impInEastAsia || impIso === 'IND' || impInGulf) {
        primaryChokepoints.push('suez_canal', 'bab_el_mandeb');
        if (impInGulf) primaryChokepoints.push('strait_of_hormuz');
        if (impInEastAsia) primaryChokepoints.push('strait_of_malacca');
      }
    }
  } else if (AMERICAS.has(expIso)) {
    if (impInEastAsia) {
      primaryChokepoints.push('panama_canal');
    } else if (impIso === 'IND') {
      primaryChokepoints.push('suez_canal', 'bab_el_mandeb');
    } else if (impInGulf) {
      primaryChokepoints.push('suez_canal', 'bab_el_mandeb', 'strait_of_hormuz');
    }
  } else if (expIso === 'IND') {
    if (impInEastAsia) {
      primaryChokepoints.push('strait_of_malacca');
    } else if (impInGulf) {
      primaryChokepoints.push('strait_of_hormuz');
    }
  } else if (expInEurope && !impInEurope) {
    if (impInGulf) {
      primaryChokepoints.push('suez_canal', 'bab_el_mandeb', 'strait_of_hormuz');
    } else if (impInEastAsia || impIso === 'IND') {
      primaryChokepoints.push('suez_canal', 'bab_el_mandeb');
      if (impInEastAsia) primaryChokepoints.push('strait_of_malacca');
    }
  } else if (expInEastAsia && !impInEastAsia) {
    if (impInEurope) {
      primaryChokepoints.push('strait_of_malacca', 'bab_el_mandeb', 'suez_canal');
    }
  }

  routes.push({
    routeId: `${expIso}-${impIso}-primary`,
    label: 'Primary Maritime/Corridor',
    chokepoints: Array.from(new Set(primaryChokepoints)),
    distanceKm: directDist * 1.28, // maritime routing factor over great-circle
    bypassId: null,
    isDetour: false,
  });

  // 2. Cape of Good Hope detour if primary uses Suez or Bab el-Mandeb (and not Hormuz-blocked at origin)
  if (
    primaryChokepoints.includes('suez_canal') ||
    primaryChokepoints.includes('bab_el_mandeb')
  ) {
    const capeChokepoints = primaryChokepoints.filter(
      (cp) => cp !== 'suez_canal' && cp !== 'bab_el_mandeb',
    );
    capeChokepoints.push('cape_of_good_hope');
    routes.push({
      routeId: `${expIso}-${impIso}-cape`,
      label: 'Cape of Good Hope Detour',
      chokepoints: Array.from(new Set(capeChokepoints)),
      distanceKm: directDist * 1.28 + 6500,
      bypassId: null,
      isDetour: true,
    });
  }

  // 3. Panama -> Cape Horn / Trans-Pacific detour if Panama Canal is traversed
  if (primaryChokepoints.includes('panama_canal')) {
    const pacificChokepoints = primaryChokepoints.filter((cp) => cp !== 'panama_canal');
    routes.push({
      routeId: `${expIso}-${impIso}-pacific`,
      label: 'West Coast / Cape Horn Detour',
      chokepoints: pacificChokepoints,
      distanceKm: directDist * 1.28 + 3800,
      bypassId: null,
      isDetour: true,
    });
  }

  // 4. Pipeline bypasses (e.g., Saudi Petroline to Yanbu, UAE Habshan-Fujairah)
  for (const bypass of Object.values(bypasses)) {
    if (!bypass.operational) continue;
    if (bypass.ownerIso3 !== expIso) continue;
    if (bypass.commodity !== commodity) continue;
    if (!primaryChokepoints.includes(bypass.bypassesChokepointId)) continue;

    // Determine downstream chokepoints after the pipeline terminal
    const downstream = primaryChokepoints.filter((cp) => cp !== bypass.bypassesChokepointId);
    if (bypass.id === 'saudi_east_west_yanbu') {
      // Yanbu is on the Red Sea: Asia/India cargoes transit Bab el-Mandeb; Europe cargoes transit Suez
      if (impInEastAsia || impIso === 'IND') {
        if (!downstream.includes('bab_el_mandeb')) downstream.unshift('bab_el_mandeb');
      } else if (impInEurope || AMERICAS.has(impIso)) {
        // Already includes suez_canal; remove bab_el_mandeb since Yanbu is north of Bab el-Mandeb
        const idx = downstream.indexOf('bab_el_mandeb');
        if (idx >= 0) downstream.splice(idx, 1);
      }
    }

    routes.push({
      routeId: `${expIso}-${impIso}-bypass-${bypass.id}`,
      label: bypass.name,
      chokepoints: Array.from(new Set(downstream)),
      distanceKm: directDist * 1.24,
      bypassId: bypass.id,
      isDetour: false,
    });
  }

  return routes;
}
