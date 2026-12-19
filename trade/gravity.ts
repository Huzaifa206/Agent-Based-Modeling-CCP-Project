import type { SimConfig } from '@sim/config';
import type { CommodityId, CountryState, DyadRelation } from '@sim/types';

const EARTH_RADIUS_KM = 6371;

export function greatCircleKm(a: [number, number], b: [number, number]): number {
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(rLat1) * Math.cos(rLat2) * sinDLon * sinDLon;
  const dist = 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.max(dist, 250);
}

export type GravityPriorTable = Record<CommodityId, Record<string, Record<string, number>>>;

/**
 * Computes and calibrates gravity-model baseline trade priors F_ij,c (in kt/week):
 * F_ij,c = k_c * (GDP_i^alpha * GDP_j^beta) / (dist_ij^gamma) * exp(delta_FTA * FTA + delta_border * border + delta_lang * lang)
 * k_c is calibrated so sum_{j,i} F_ij,c equals baseline tradeable volume min(sum supply, sum demand).
 */
export function buildCalibratedGravityPriors(
  countries: Record<string, CountryState>,
  relations: Map<string, DyadRelation>,
  commodities: readonly CommodityId[],
  config: SimConfig,
): GravityPriorTable {
  const table = {} as GravityPriorTable;
  const countryList = Object.values(countries);

  const alpha = config.gravity.alphaGdpExporter.value;
  const beta = config.gravity.betaGdpImporter.value;
  const gamma = config.gravity.gammaDistance.value;
  const dFta = config.gravity.deltaFta.value;
  const dBorder = config.gravity.deltaBorder.value;
  const dLang = config.gravity.deltaLang.value;

  for (const c of commodities) {
    const rawMap: Record<string, Record<string, number>> = {};
    let rawSum = 0;
    let totalSupply = 0;
    let totalDemand = 0;

    for (const country of countryList) {
      const net = country.productionWeekly[c] - country.baselineDemandWeekly[c];
      if (net > 0) totalSupply += net;
      if (net < 0) totalDemand += -net;
    }

    const targetVolume = Math.min(totalSupply, totalDemand);

    for (const exp of countryList) {
      const expSurplus = exp.productionWeekly[c] - exp.baselineDemandWeekly[c];
      if (expSurplus <= 0) continue;
      rawMap[exp.iso3] = {};

      for (const imp of countryList) {
        if (exp.iso3 === imp.iso3) continue;
        const impDeficit = imp.baselineDemandWeekly[c] - imp.productionWeekly[c];
        if (impDeficit <= 0) continue;

        const rel = relations.get(`${imp.iso3}->${exp.iso3}`);
        const dist = greatCircleKm(exp.centroid, imp.centroid);
        const ftaFlag = rel?.fta ? 1 : 0;
        const borderFlag = rel?.sharedBorder ? 1 : 0;
        const langFlag = rel?.sharedLanguage ? 1 : 0;

        const raw =
          ((Math.pow(exp.gdpUsdBillions, alpha) * Math.pow(imp.gdpUsdBillions, beta)) /
            Math.pow(dist, gamma)) *
          Math.exp(dFta * ftaFlag + dBorder * borderFlag + dLang * langFlag);

        rawMap[exp.iso3]![imp.iso3] = raw;
        rawSum += raw;
      }
    }

    const k = rawSum > 0 ? targetVolume / rawSum : 0;
    const calibrated: Record<string, Record<string, number>> = {};
    for (const [expIso, targets] of Object.entries(rawMap)) {
      calibrated[expIso] = {};
      for (const [impIso, val] of Object.entries(targets)) {
        calibrated[expIso]![impIso] = val * k;
      }
    }
    table[c] = calibrated;
  }

  return table;
}
