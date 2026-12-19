import * as THREE from 'three';
import { geoContains, geoEquirectangular, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { feature, mesh as topoMesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countries110m from 'world-atlas/countries-110m.json';

/** Mapping from ISO-3166 alpha-3 to world-atlas numeric ID */
export const ISO3_TO_NUMERIC: Record<string, string> = {
  USA: '840',
  CHN: '156',
  SAU: '682',
  ARE: '784',
  QAT: '634',
  IRN: '364',
  JPN: '392',
  KOR: '410',
  IND: '356',
  DEU: '276',
  GBR: '826',
  RUS: '643',
  UKR: '804',
  FRA: '250',
  ITA: '380',
  BRA: '076',
  CAN: '124',
  AUS: '036',
  EGY: '818',
  TUR: '792',
  SGP: '702',
  IDN: '360',
  NGA: '566',
  ZAF: '710',
  NOR: '578',
  NLD: '528',
  ESP: '724',
  MEX: '484',
  ARG: '032',
  KWT: '414',
  IRQ: '368',
  OMN: '512',
  YEM: '887',
  TWN: '158',
};

export const NUMERIC_TO_ISO3: Record<string, string> = Object.fromEntries(
  Object.entries(ISO3_TO_NUMERIC).map(([k, v]) => [v, k]),
);

export interface GeoFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id?: string | number;
    properties: { name?: string };
    geometry: GeoJSON.Geometry;
  }>;
}

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;

export interface GlobeLandLayer {
  texture: THREE.CanvasTexture;
  borderLines: THREE.LineSegments;
  coastLines: THREE.LineSegments;
  updateCountryColors: (colorByIso3: Record<string, string>, selectedIso3: string | null) => void;
  hitTestCountry: (lon: number, lat: number) => string | null;
  dispose: () => void;
}

function lonLatToXYZ(lon: number, lat: number, r = 1): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return [-(r * Math.sin(phi) * Math.cos(theta)), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
}

function multiLineToSegments(
  lines: number[][][],
  radius: number,
  color: number,
  opacity: number,
): THREE.LineSegments {
  const positions: number[] = [];
  for (const ring of lines) {
    for (let i = 0; i < ring.length - 1; i++) {
      const p1 = ring[i]!;
      const p2 = ring[i + 1]!;
      // Skip large antimeridian jumps
      if (Math.abs(p1[0]! - p2[0]!) > 180) continue;
      const [x1, y1, z1] = lonLatToXYZ(p1[0]!, p1[1]!, radius);
      const [x2, y2, z2] = lonLatToXYZ(p2[0]!, p2[1]!, radius);
      positions.push(x1, y1, z1, x2, y2, z2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  return new THREE.LineSegments(geo, mat);
}

/**
 * Creates the Natural Earth globe texture + 3D coastline/border LineSegments.
 */
export function createGlobeLandLayer(): GlobeLandLayer {
  const topo = countries110m as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
    land: GeometryCollection;
  }>;

  const countriesGeo = feature(topo, topo.objects.countries) as unknown as GeoFeatureCollection;
  const bordersMulti = topoMesh(topo, topo.objects.countries, (a, b) => a !== b);
  const coastsMulti = topoMesh(topo, topo.objects.land);

  // Canvas for dynamic country fills (parchment #c9c0a4 + stress tints)
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = ATLAS_HEIGHT;
  const ctx = canvas.getContext('2d')!;

  const projection = geoEquirectangular()
    .scale(ATLAS_WIDTH / (2 * Math.PI))
    .translate([ATLAS_WIDTH / 2, ATLAS_HEIGHT / 2]);

  const path = geoPath(projection, ctx);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const updateCountryColors = (
    colorByIso3: Record<string, string>,
    selectedIso3: string | null,
  ) => {
    // Ocean ink base
    ctx.fillStyle = '#14181d';
    ctx.fillRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);

    for (const feat of countriesGeo.features) {
      const numId = String(feat.id ?? '').padStart(3, '0');
      const iso3 = NUMERIC_TO_ISO3[numId];
      let fill = '#6e6a5b'; // Muted parchment for non-active background states
      if (iso3) {
        fill = colorByIso3[iso3] ?? '#c9c0a4';
      }
      ctx.beginPath();
      path(feat as GeoPermissibleObjects);
      ctx.fillStyle = fill;
      ctx.fill();

      // Thin border outline directly on texture for clean fill separation
      ctx.strokeStyle = iso3 && iso3 === selectedIso3 ? '#e8e2d0' : '#1b2026';
      ctx.lineWidth = iso3 && iso3 === selectedIso3 ? 2.0 : 0.7;
      ctx.stroke();
    }
    texture.needsUpdate = true;
  };

  // Initial paint
  updateCountryColors({}, null);

  // Build crisp 3D hairline borders and coasts slightly above sphere surface
  const borderLines = multiLineToSegments(
    bordersMulti.coordinates as number[][][],
    1.0008,
    0x1b2026,
    0.75,
  );
  const coastLines = multiLineToSegments(
    coastsMulti.coordinates as number[][][],
    1.001,
    0x4a525c,
    0.8,
  );

  // Pre-filter active features for fast hit-testing
  const activeFeatures = countriesGeo.features
    .map((f) => {
      const numId = String(f.id ?? '').padStart(3, '0');
      const iso3 = NUMERIC_TO_ISO3[numId];
      return iso3 ? { iso3, feature: f } : null;
    })
    .filter((x): x is { iso3: string; feature: GeoFeatureCollection['features'][number] } => x !== null);

  const hitTestCountry = (lon: number, lat: number): string | null => {
    for (const item of activeFeatures) {
      if (geoContains(item.feature as GeoPermissibleObjects, [lon, lat])) {
        return item.iso3;
      }
    }
    return null;
  };

  const dispose = () => {
    texture.dispose();
    borderLines.geometry.dispose();
    (borderLines.material as THREE.Material).dispose();
    coastLines.geometry.dispose();
    (coastLines.material as THREE.Material).dispose();
  };

  return {
    texture,
    borderLines,
    coastLines,
    updateCountryColors,
    hitTestCountry,
    dispose,
  };
}
