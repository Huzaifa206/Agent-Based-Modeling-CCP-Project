import type { ChokepointState } from '@sim/types';

export interface MaritimeNode {
  id: string;
  label: string;
  coords: [number, number]; // [lon, lat]
  chokepointId?: string;
}

export interface MaritimeEdge {
  from: string;
  to: string;
  distanceKm: number;
  baseFuelCostUsdPerTon: number;
  chokepointId?: string;
  isAlternative?: boolean;
}

export interface ShortestPathResult {
  nodes: string[];
  coords: Array<[number, number]>;
  chokepoints: string[];
  totalDistanceKm: number;
  totalCost: number;
  reachable: boolean;
}

const NODES: MaritimeNode[] = [
  { id: 'arabian_gulf', label: 'Arabian Gulf', coords: [51.5, 26.2] },
  { id: 'hormuz', label: 'Strait of Hormuz', coords: [56.25, 26.56], chokepointId: 'strait_of_hormuz' },
  { id: 'gulf_of_oman', label: 'Gulf of Oman', coords: [58.5, 24.5] },
  { id: 'arabian_sea', label: 'Arabian Sea', coords: [64.0, 15.0] },
  { id: 'bab_el_mandeb', label: 'Bab el-Mandeb', coords: [43.33, 12.58], chokepointId: 'bab_el_mandeb' },
  { id: 'red_sea', label: 'Red Sea', coords: [38.0, 21.0] },
  { id: 'suez', label: 'Suez Canal', coords: [32.34, 30.58], chokepointId: 'suez_canal' },
  { id: 'east_med', label: 'East Mediterranean', coords: [27.0, 34.5] },
  { id: 'turkish_straits', label: 'Turkish Straits', coords: [29.06, 41.12], chokepointId: 'turkish_straits' },
  { id: 'black_sea', label: 'Black Sea', coords: [32.0, 44.5] },
  { id: 'west_med', label: 'West Mediterranean', coords: [5.0, 37.0] },
  { id: 'north_atlantic', label: 'North Atlantic', coords: [-28.0, 42.0] },
  { id: 'north_sea', label: 'North Sea', coords: [3.5, 55.0] },
  { id: 'danish_straits', label: 'Danish Straits', coords: [11.0, 55.6], chokepointId: 'danish_straits' },
  { id: 'cape_good_hope', label: 'Cape of Good Hope', coords: [18.47, -34.36], chokepointId: 'cape_of_good_hope' },
  { id: 'south_atlantic', label: 'South Atlantic', coords: [-25.0, -20.0] },
  { id: 'panama', label: 'Panama Canal', coords: [-79.68, 9.08], chokepointId: 'panama_canal' },
  { id: 'indian_ocean', label: 'Indian Ocean', coords: [82.0, 2.0] },
  { id: 'malacca', label: 'Strait of Malacca', coords: [101.2, 2.5], chokepointId: 'strait_of_malacca' },
  { id: 'sunda', label: 'Sunda Strait', coords: [105.78, -5.92], chokepointId: 'sunda_strait' },
  { id: 'lombok', label: 'Lombok Strait', coords: [115.73, -8.78], chokepointId: 'lombok_strait' },
  { id: 'south_china_sea', label: 'South China Sea', coords: [114.0, 14.0] },
  { id: 'taiwan_strait', label: 'Taiwan Strait', coords: [119.5, 24.5], chokepointId: 'taiwan_strait' },
  { id: 'east_china_sea', label: 'East China Sea', coords: [125.0, 30.0] },
  { id: 'korea_strait', label: 'Korea Strait', coords: [129.3, 34.4], chokepointId: 'korea_strait' },
  { id: 'north_pacific', label: 'North Pacific', coords: [-155.0, 34.0] },
];

const EDGES: MaritimeEdge[] = [
  { from: 'arabian_gulf', to: 'hormuz', distanceKm: 600, baseFuelCostUsdPerTon: 1.8, chokepointId: 'strait_of_hormuz' },
  { from: 'hormuz', to: 'gulf_of_oman', distanceKm: 350, baseFuelCostUsdPerTon: 1.0 },
  { from: 'gulf_of_oman', to: 'arabian_sea', distanceKm: 1300, baseFuelCostUsdPerTon: 3.5 },
  { from: 'arabian_sea', to: 'bab_el_mandeb', distanceKm: 2400, baseFuelCostUsdPerTon: 6.5, chokepointId: 'bab_el_mandeb' },
  { from: 'bab_el_mandeb', to: 'red_sea', distanceKm: 1200, baseFuelCostUsdPerTon: 3.2 },
  { from: 'red_sea', to: 'suez', distanceKm: 1350, baseFuelCostUsdPerTon: 3.8, chokepointId: 'suez_canal' },
  { from: 'suez', to: 'east_med', distanceKm: 650, baseFuelCostUsdPerTon: 2.0 },
  { from: 'east_med', to: 'turkish_straits', distanceKm: 900, baseFuelCostUsdPerTon: 2.5, chokepointId: 'turkish_straits' },
  { from: 'turkish_straits', to: 'black_sea', distanceKm: 450, baseFuelCostUsdPerTon: 1.4 },
  { from: 'east_med', to: 'west_med', distanceKm: 2100, baseFuelCostUsdPerTon: 5.8 },
  { from: 'west_med', to: 'north_atlantic', distanceKm: 3200, baseFuelCostUsdPerTon: 8.5 },
  { from: 'north_atlantic', to: 'north_sea', distanceKm: 2400, baseFuelCostUsdPerTon: 6.5 },
  { from: 'north_sea', to: 'danish_straits', distanceKm: 650, baseFuelCostUsdPerTon: 1.9, chokepointId: 'danish_straits' },
  // Cape of Good Hope alternative
  { from: 'arabian_sea', to: 'cape_good_hope', distanceKm: 6800, baseFuelCostUsdPerTon: 19.0, chokepointId: 'cape_of_good_hope', isAlternative: true },
  { from: 'indian_ocean', to: 'cape_good_hope', distanceKm: 7600, baseFuelCostUsdPerTon: 21.0, chokepointId: 'cape_of_good_hope', isAlternative: true },
  { from: 'cape_good_hope', to: 'south_atlantic', distanceKm: 4800, baseFuelCostUsdPerTon: 13.0, isAlternative: true },
  { from: 'south_atlantic', to: 'north_atlantic', distanceKm: 6900, baseFuelCostUsdPerTon: 18.5, isAlternative: true },
  { from: 'south_atlantic', to: 'panama', distanceKm: 6200, baseFuelCostUsdPerTon: 16.5 },
  { from: 'north_atlantic', to: 'panama', distanceKm: 5400, baseFuelCostUsdPerTon: 14.5, chokepointId: 'panama_canal' },
  { from: 'panama', to: 'north_pacific', distanceKm: 8800, baseFuelCostUsdPerTon: 23.0 },
  // Indian Ocean & SE Asia chokepoints + Sunda/Lombok alternatives
  { from: 'arabian_sea', to: 'indian_ocean', distanceKm: 2600, baseFuelCostUsdPerTon: 7.0 },
  { from: 'indian_ocean', to: 'malacca', distanceKm: 2400, baseFuelCostUsdPerTon: 6.5, chokepointId: 'strait_of_malacca' },
  { from: 'malacca', to: 'south_china_sea', distanceKm: 1800, baseFuelCostUsdPerTon: 5.0 },
  { from: 'indian_ocean', to: 'sunda', distanceKm: 2850, baseFuelCostUsdPerTon: 8.2, chokepointId: 'sunda_strait', isAlternative: true },
  { from: 'sunda', to: 'south_china_sea', distanceKm: 2250, baseFuelCostUsdPerTon: 6.4, isAlternative: true },
  { from: 'indian_ocean', to: 'lombok', distanceKm: 3900, baseFuelCostUsdPerTon: 11.2, chokepointId: 'lombok_strait', isAlternative: true },
  { from: 'lombok', to: 'south_china_sea', distanceKm: 3100, baseFuelCostUsdPerTon: 8.9, isAlternative: true },
  // East Asia
  { from: 'south_china_sea', to: 'taiwan_strait', distanceKm: 1350, baseFuelCostUsdPerTon: 3.8, chokepointId: 'taiwan_strait' },
  { from: 'taiwan_strait', to: 'east_china_sea', distanceKm: 900, baseFuelCostUsdPerTon: 2.5 },
  { from: 'south_china_sea', to: 'east_china_sea', distanceKm: 2350, baseFuelCostUsdPerTon: 6.8, isAlternative: true },
  { from: 'east_china_sea', to: 'korea_strait', distanceKm: 650, baseFuelCostUsdPerTon: 1.9, chokepointId: 'korea_strait' },
  { from: 'korea_strait', to: 'north_pacific', distanceKm: 6200, baseFuelCostUsdPerTon: 17.0 },
  { from: 'east_china_sea', to: 'north_pacific', distanceKm: 6500, baseFuelCostUsdPerTon: 17.8 },
];

const NODE_MAP = new Map<string, MaritimeNode>(NODES.map((n) => [n.id, n]));
const ADJ = new Map<string, Array<{ neighbor: string; edge: MaritimeEdge }>>();

for (const n of NODES) ADJ.set(n.id, []);
for (const e of EDGES) {
  ADJ.get(e.from)?.push({ neighbor: e.to, edge: e });
  ADJ.get(e.to)?.push({ neighbor: e.from, edge: e });
}

export function getMaritimeNodes(): readonly MaritimeNode[] {
  return NODES;
}

export function getMaritimeEdges(): readonly MaritimeEdge[] {
  return EDGES;
}

/**
 * Risk- and congestion-weighted Dijkstra shortest path on the global maritime network.
 * Closed chokepoints are treated as impassable (edge cost = Infinity).
 */
export function findOptimalMaritimePath(
  originNodeId: string,
  destNodeId: string,
  chokepoints: Record<string, ChokepointState>,
  congestionByChokepoint: Record<string, number> = {},
): ShortestPathResult {
  if (originNodeId === destNodeId) {
    const n = NODE_MAP.get(originNodeId);
    return {
      nodes: [originNodeId],
      coords: n ? [n.coords] : [],
      chokepoints: [],
      totalDistanceKm: 0,
      totalCost: 0,
      reachable: Boolean(n),
    };
  }

  const dist = new Map<string, number>();
  const kmMap = new Map<string, number>();
  const prev = new Map<string, { node: string; chokepointId?: string } | null>();
  const visited = new Set<string>();

  for (const n of NODES) {
    dist.set(n.id, Infinity);
    kmMap.set(n.id, 0);
    prev.set(n.id, null);
  }
  dist.set(originNodeId, 0);

  while (visited.size < NODES.length) {
    let bestNode: string | null = null;
    let bestCost = Infinity;
    for (const [id, c] of dist.entries()) {
      if (!visited.has(id) && c < bestCost) {
        bestCost = c;
        bestNode = id;
      }
    }
    if (bestNode === null || bestCost === Infinity) break;
    if (bestNode === destNodeId) break;
    visited.add(bestNode);

    const neighbors = ADJ.get(bestNode) ?? [];
    for (const { neighbor, edge } of neighbors) {
      if (visited.has(neighbor)) continue;
      let edgeCost = edge.baseFuelCostUsdPerTon;
      let cpId = edge.chokepointId;
      if (!cpId) {
        const nodeCp = NODE_MAP.get(neighbor)?.chokepointId;
        if (nodeCp) cpId = nodeCp;
      }

      if (cpId) {
        const cp = chokepoints[cpId];
        if (cp) {
          if (cp.status === 'closed' || cp.capacityFraction <= 0.01) {
            continue; // Closed route cannot be traversed
          }
          const congestion = congestionByChokepoint[cpId] ?? 0;
          const riskPenalty = cp.riskIndex * 38;
          const capPenalty = (1 - cp.capacityFraction) * 28;
          const congPenalty = congestion * 18;
          edgeCost += riskPenalty + capPenalty + congPenalty;
        }
      }

      const candCost = bestCost + edgeCost;
      if (candCost < (dist.get(neighbor) ?? Infinity)) {
        dist.set(neighbor, candCost);
        kmMap.set(neighbor, (kmMap.get(bestNode) ?? 0) + edge.distanceKm);
        prev.set(neighbor, { node: bestNode, chokepointId: cpId });
      }
    }
  }

  const finalCost = dist.get(destNodeId) ?? Infinity;
  if (finalCost === Infinity) {
    return {
      nodes: [],
      coords: [],
      chokepoints: [],
      totalDistanceKm: Infinity,
      totalCost: Infinity,
      reachable: false,
    };
  }

  const pathNodes: string[] = [];
  const cpSet = new Set<string>();
  let cur: string | null = destNodeId;
  while (cur) {
    pathNodes.push(cur);
    const p = prev.get(cur);
    if (p?.chokepointId) cpSet.add(p.chokepointId);
    cur = p ? p.node : null;
  }
  pathNodes.reverse();

  return {
    nodes: pathNodes,
    coords: pathNodes.map((id) => NODE_MAP.get(id)!.coords),
    chokepoints: Array.from(cpSet),
    totalDistanceKm: kmMap.get(destNodeId) ?? 0,
    totalCost: Math.round(finalCost * 100) / 100,
    reachable: true,
  };
}

export function countryToMaritimeNode(iso3: string): string {
  switch (iso3) {
    case 'SAU':
    case 'ARE':
    case 'QAT':
    case 'IRN':
      return 'arabian_gulf';
    case 'IND':
      return 'arabian_sea';
    case 'EGY':
      return 'red_sea';
    case 'TUR':
      return 'east_med';
    case 'UKR':
      return 'black_sea';
    case 'DEU':
    case 'GBR':
    case 'FRA':
    case 'NLD':
    case 'NOR':
      return 'north_sea';
    case 'ITA':
      return 'west_med';
    case 'RUS':
      return 'danish_straits';
    case 'USA':
    case 'CAN':
    case 'MEX':
      return 'north_atlantic';
    case 'BRA':
    case 'NGA':
      return 'south_atlantic';
    case 'SGP':
      return 'malacca';
    case 'AUS':
      return 'lombok';
    case 'CHN':
    case 'TWN':
      return 'south_china_sea';
    case 'JPN':
    case 'KOR':
      return 'korea_strait';
    default:
      return 'indian_ocean';
  }
}
