import type {
  AircraftAgent,
  BilateralFlow,
  ChokepointState,
  CountryState,
  NavalTaskForceAgent,
  PortAuthorityAgent,
  SimAgentsSnapshot,
  VesselAgent,
} from '@sim/types';
import { countryToMaritimeNode, findOptimalMaritimePath } from '@trade/maritimeGraph';

const PORT_DEFS: Array<{ id: string; name: string; countryIso3: string; coords: [number, number]; capKt: number }> = [
  { id: 'port_ras_tanura', name: 'Ras Tanura / Yanbu', countryIso3: 'SAU', coords: [50.15, 26.64], capKt: 12000 },
  { id: 'port_fujairah', name: 'Fujairah / Jebel Ali', countryIso3: 'ARE', coords: [56.34, 25.12], capKt: 8500 },
  { id: 'port_singapore', name: 'Port of Singapore', countryIso3: 'SGP', coords: [103.82, 1.26], capKt: 16000 },
  { id: 'port_shanghai', name: 'Shanghai / Ningbo', countryIso3: 'CHN', coords: [121.49, 31.23], capKt: 18000 },
  { id: 'port_rotterdam', name: 'Port of Rotterdam', countryIso3: 'NLD', coords: [4.48, 51.92], capKt: 14000 },
  { id: 'port_houston', name: 'Houston / Gulf Coast', countryIso3: 'USA', coords: [-95.36, 29.76], capKt: 13500 },
  { id: 'port_yokohama', name: 'Yokohama / Tokyo Bay', countryIso3: 'JPN', coords: [139.64, 35.44], capKt: 10500 },
  { id: 'port_busan', name: 'Port of Busan', countryIso3: 'KOR', coords: [129.04, 35.1], capKt: 9200 },
  { id: 'port_mumbai', name: 'JNPT Mumbai', countryIso3: 'IND', coords: [72.95, 18.95], capKt: 8800 },
  { id: 'port_port_said', name: 'Port Said / Suez', countryIso3: 'EGY', coords: [32.3, 31.26], capKt: 7600 },
];

function lerpCoords(a: [number, number], b: [number, number], t: number): [number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function samplePath(coords: Array<[number, number]>, progress: number): [number, number] {
  if (coords.length === 0) return [0, 0];
  if (coords.length === 1) return coords[0]!;
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (coords.length - 1);
  const idx = Math.min(coords.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  return lerpCoords(coords[idx]!, coords[idx + 1]!, localT);
}

/**
 * Generates and updates stateful Cargo Vessel, Aircraft, Naval Task Force, and
 * Port Authority agents directly from actual simulation trade flows and chokepoints.
 */
export function buildSimAgentsSnapshot(params: {
  tick: number;
  flows: readonly BilateralFlow[];
  countries: Record<string, CountryState>;
  chokepoints: Record<string, ChokepointState>;
}): SimAgentsSnapshot {
  const { tick, flows, countries, chokepoints } = params;

  // Top flows drive live cargo vessel agents
  const topFlows = [...flows]
    .filter((f) => f.allocatedKt > 20)
    .sort((a, b) => b.allocatedKt - a.allocatedKt)
    .slice(0, 48);

  const vessels: VesselAgent[] = topFlows.map((flow, idx) => {
    const originNode = countryToMaritimeNode(flow.exporter);
    const destNode = countryToMaritimeNode(flow.importer);
    const path = findOptimalMaritimePath(originNode, destNode, chokepoints);
    const coords: Array<[number, number]> =
      path.coords.length >= 2
        ? path.coords
        : [
            countries[flow.exporter]?.centroid ?? [0, 0],
            countries[flow.importer]?.centroid ?? [0, 0],
          ];
    const progress = ((tick * 0.14 + idx * 0.19) % 1);
    const isRerouted = flow.routeId.includes('-cape') || Boolean(flow.bypassUsedId);
    const maxRisk = path.chokepoints.reduce(
      (acc, cpId) => Math.max(acc, chokepoints[cpId]?.riskIndex ?? 0),
      0,
    );
    const status: VesselAgent['status'] =
      maxRisk > 0.6 ? 'delayed' : isRerouted ? 'rerouted' : progress > 0.94 ? 'arrived' : 'en_route';

    return {
      id: `vsl-${flow.exporter}-${flow.importer}-${flow.commodity}-${idx}`,
      name: `${flow.commodity.toUpperCase()} CARRIER ${idx + 1}`,
      ownerIso3: flow.exporter,
      exporter: flow.exporter,
      importer: flow.importer,
      commodity: flow.commodity,
      cargoKt: Math.round(flow.allocatedKt),
      capacityKt: Math.round(Math.max(flow.allocatedKt * 1.15, 250)),
      currentCoords: samplePath(coords, progress),
      progress: Math.round(progress * 100) / 100,
      etaTicks: Math.max(1, Math.round((1 - progress) * Math.max(2, path.totalDistanceKm / 3500))),
      routeId: flow.routeId,
      waypoints: coords,
      chokepointsTraversed: path.chokepoints,
      status,
      riskExposure: Math.round(maxRisk * 100) / 100,
    };
  });

  // Naval task forces deployed near disrupted or strategic chokepoints
  const navalTaskForces: NavalTaskForceAgent[] = [];
  for (const cp of Object.values(chokepoints)) {
    if (cp.status !== 'open' || cp.controllerIso3) {
      const owner = cp.controllerIso3 ?? 'USA';
      const country = countries[owner];
      navalTaskForces.push({
        id: `ntf-${cp.id}-${owner}`,
        ownerIso3: owner,
        chokepointId: cp.id,
        mission:
          cp.status === 'closed'
            ? 'blockade'
            : cp.status === 'restricted'
              ? 'deterrence'
              : cp.status === 'harassed'
                ? 'escort'
                : 'patrol',
        strength: Math.round(country?.military.naval ?? 50),
        coordinates: [cp.coordinates[0], cp.coordinates[1]],
        readiness: Math.round(country?.military.readiness ?? 75),
      });
    }
  }

  // Aircraft agents (semiconductor air-freight & maritime patrol)
  const aircraft: AircraftAgent[] = [];
  const semiFlows = flows
    .filter((f) => f.commodity === 'semiconductors' && f.allocatedKt > 0)
    .slice(0, 8);
  semiFlows.forEach((f, idx) => {
    const o = countries[f.exporter]?.centroid ?? [121, 24];
    const d = countries[f.importer]?.centroid ?? [-98, 39];
    const progress = (tick * 0.31 + idx * 0.23) % 1;
    aircraft.push({
      id: `air-${f.exporter}-${f.importer}-${idx}`,
      ownerIso3: f.exporter,
      type: 'cargo',
      originIso3: f.exporter,
      targetCoords: d,
      currentCoords: lerpCoords(o, d, progress),
      progress: Math.round(progress * 100) / 100,
      status: progress < 0.8 ? 'active' : 'returning',
    });
  });

  // Port authority agents with real flow-based congestion
  const ports: PortAuthorityAgent[] = PORT_DEFS.filter((p) => Boolean(countries[p.countryIso3])).map((p) => {
    const throughput = flows
      .filter((f) => f.exporter === p.countryIso3 || f.importer === p.countryIso3)
      .reduce((acc, f) => acc + f.allocatedKt, 0);
    const congestionIndex = Math.min(1, throughput / Math.max(1, p.capKt * 1.4));
    const status: PortAuthorityAgent['status'] =
      congestionIndex > 0.82 ? 'disrupted' : congestionIndex > 0.58 ? 'congested' : 'normal';
    return {
      id: p.id,
      name: p.name,
      countryIso3: p.countryIso3,
      coordinates: p.coords,
      congestionIndex: Math.round(congestionIndex * 100) / 100,
      capacityKtWeekly: p.capKt,
      throughputKtWeekly: Math.round(throughput),
      status,
    };
  });

  return { vessels, aircraft, navalTaskForces, ports };
}
