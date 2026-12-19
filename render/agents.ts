import * as THREE from 'three';
import type { SimSnapshot } from '@sim/types';
import { buildFlowWaypoints, COUNTRY_PORT_COORDS, type RouteWaypoint } from '@trade/waypoints';
import type { LoadedSpriteAtlas } from './atlas';

export const MAX_AGENT_INSTANCES = 3000;

export type ZoomLod = 16 | 32 | 64;

interface AgentTrack {
  points: THREE.Vector3[]; // sphere unit vectors
  cumDist: number[];
  totalDist: number;
  spriteBase: string;
  phaseOffset: number;
  speedRadPerSec: number;
  scaleFactor: number;
  tintHex: number;
  isAir: boolean;
  altitude: number;
  visibleMinZoom: number; // 0 = always, 1 = L1+, 2 = L2+
}

function lonLatToVec3(lon: number, lat: number, r = 1): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(r * Math.sin(phi) * Math.cos(theta)),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

function subdivideSphericalWaypoints(wps: RouteWaypoint[], stepRad = 0.08): THREE.Vector3[] {
  if (wps.length < 2) return [];
  const result: THREE.Vector3[] = [];
  for (let i = 0; i < wps.length - 1; i++) {
    const a = lonLatToVec3(wps[i]!.lon, wps[i]!.lat, 1);
    const b = lonLatToVec3(wps[i + 1]!.lon, wps[i + 1]!.lat, 1);
    const angle = a.angleTo(b);
    const steps = Math.max(2, Math.ceil(angle / stepRad));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      result.push(a.clone().lerp(b, t).normalize());
    }
  }
  const last = wps[wps.length - 1]!;
  result.push(lonLatToVec3(last.lon, last.lat, 1));
  return result;
}

function computeCumDist(pts: THREE.Vector3[]): { cumDist: number[]; totalDist: number } {
  const cumDist = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += pts[i - 1]!.angleTo(pts[i]!);
    cumDist.push(total);
  }
  return { cumDist, totalDist: Math.max(0.001, total) };
}

function sampleTrack(pts: THREE.Vector3[], cumDist: number[], totalDist: number, u: number): {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
} {
  const target = ((u % 1) + 1) % 1 * totalDist;
  let lo = 0;
  let hi = cumDist.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cumDist[mid]! <= target) lo = mid;
    else hi = mid;
  }
  const segLen = Math.max(1e-6, cumDist[hi]! - cumDist[lo]!);
  const frac = (target - cumDist[lo]!) / segLen;
  const p0 = pts[lo]!;
  const p1 = pts[hi]!;
  const pos = p0.clone().lerp(p1, frac).normalize();
  const dir = p1.clone().sub(p0);
  if (dir.lengthSq() < 1e-10) {
    dir.set(0, 1, 0);
  }
  return { pos, dir };
}

export class InstancedAgentLayer {
  public readonly mesh: THREE.InstancedMesh;
  private atlas: LoadedSpriteAtlas | null = null;
  private tracks: AgentTrack[] = [];
  private activeCount = 0;
  private uvAttr: THREE.InstancedBufferAttribute;
  private alphaAttr: THREE.InstancedBufferAttribute;
  private tintAttr: THREE.InstancedBufferAttribute;
  private currentLod: ZoomLod = 32;
  private currentZoomTier = 0;

  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpX = new THREE.Vector3();
  private readonly tmpY = new THREE.Vector3();
  private readonly tmpZ = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    const uvRects = new Float32Array(MAX_AGENT_INSTANCES * 4);
    const alphas = new Float32Array(MAX_AGENT_INSTANCES);
    const tints = new Float32Array(MAX_AGENT_INSTANCES * 3);

    this.uvAttr = new THREE.InstancedBufferAttribute(uvRects, 4);
    this.uvAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.tintAttr = new THREE.InstancedBufferAttribute(tints, 3);
    this.tintAttr.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('aUvRect', this.uvAttr);
    geo.setAttribute('aAlpha', this.alphaAttr);
    geo.setAttribute('aTint', this.tintAttr);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: null },
        uHasAtlas: { value: 0 },
      },
      vertexShader: `
        attribute vec4 aUvRect;
        attribute float aAlpha;
        attribute vec3 aTint;
        varying vec2 vUv;
        varying float vAlpha;
        varying vec3 vTint;

        void main() {
          vUv = vec2(
            mix(aUvRect.x, aUvRect.z, uv.x),
            mix(aUvRect.w, aUvRect.y, uv.y)
          );
          vAlpha = aAlpha;
          vTint = aTint;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uHasAtlas;
        varying vec2 vUv;
        varying float vAlpha;
        varying vec3 vTint;

        void main() {
          if (vAlpha <= 0.01) discard;
          if (uHasAtlas < 0.5) {
            gl_FragColor = vec4(vTint, vAlpha);
            return;
          }
          vec4 tex = texture2D(uAtlas, vUv);
          if (tex.a < 0.08) discard;
          gl_FragColor = vec4(tex.rgb * vTint, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_AGENT_INSTANCES);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  public setAtlas(atlas: LoadedSpriteAtlas): void {
    this.atlas = atlas;
    const mat = this.mesh.material as THREE.ShaderMaterial;
    mat.uniforms.uAtlas!.value = atlas.texture;
    mat.uniforms.uHasAtlas!.value = 1;
    mat.needsUpdate = true;
    this.refreshAttributes();
  }

  /**
   * Rebuilds deterministic vessel, naval, and air tracks directly from current SimSnapshot flows,
   * chokepoint states, and bilateral relations.
   */
  public syncFromSnapshot(snapshot: SimSnapshot): void {
    const nextTracks: AgentTrack[] = [];

    // 1. Maritime cargo ships from active bilateral trade flows
    const activeFlows = snapshot.flows
      .filter((f) => f.allocatedKt > 5)
      .sort((a, b) => b.allocatedKt - a.allocatedKt);

    for (let fIdx = 0; fIdx < activeFlows.length && nextTracks.length < MAX_AGENT_INSTANCES - 400; fIdx++) {
      const flow = activeFlows[fIdx]!;
      const wps = buildFlowWaypoints(flow);
      if (wps.length < 2) continue;
      // Exclude pipeline overland leg from maritime vessel placement
      const seaWps = wps.filter((w, idx) => !(w.isPipeline && idx === 1));
      const pts = subdivideSphericalWaypoints(seaWps, 0.07);
      if (pts.length < 2) continue;
      const { cumDist, totalDist } = computeCumDist(pts);

      // Slow down vessels if a traversed chokepoint is harassed/restricted
      let minCap = 1.0;
      for (const cpId of flow.chokepointsTraversed) {
        const cp = snapshot.chokepoints[cpId];
        if (cp) minCap = Math.min(minCap, cp.capacityFraction);
      }

      const spriteBase =
        flow.commodity === 'crude'
          ? flow.allocatedKt > 800
            ? 'ship_vlcc'
            : 'ship_crude_tanker'
          : flow.commodity === 'lng'
            ? 'ship_lng_carrier'
            : 'ship_bulk_carrier';

      const tintHex = flow.bypassUsedId
        ? 0xd9a441
        : flow.leakageKt > 10
          ? 0xc9c0a4
          : 0xffffff;

      const shipCount = Math.max(1, Math.min(24, Math.ceil(flow.allocatedKt / 95)));
      const baseSpeed = (0.022 + (fIdx % 5) * 0.002) * (0.25 + 0.75 * minCap);

      for (let s = 0; s < shipCount && nextTracks.length < MAX_AGENT_INSTANCES - 350; s++) {
        nextTracks.push({
          points: pts,
          cumDist,
          totalDist,
          spriteBase,
          phaseOffset: (s / shipCount + ((fIdx * 0.17) % 1)) % 1,
          speedRadPerSec: baseSpeed,
          scaleFactor: flow.commodity === 'crude' && flow.allocatedKt > 800 ? 1.15 : 1.0,
          tintHex,
          isAir: false,
          altitude: 1.006,
          visibleMinZoom: s < 3 ? 0 : s < 9 ? 1 : 2,
        });
      }
    }

    // 2. Container & feeder shipping backbone scaled by country manufacturing export share
    const majorExporters = Object.values(snapshot.countries)
      .filter((c) => c.manufacturingExportShare > 0.35)
      .sort((a, b) => b.gdpUsdBillions - a.gdpUsdBillions);

    for (let i = 0; i < majorExporters.length && nextTracks.length < MAX_AGENT_INSTANCES - 250; i++) {
      const exp = majorExporters[i]!;
      const pA = COUNTRY_PORT_COORDS[exp.iso3];
      if (!pA) continue;
      for (let j = 0; j < majorExporters.length && nextTracks.length < MAX_AGENT_INSTANCES - 250; j++) {
        if (i === j) continue;
        const imp = majorExporters[j]!;
        const pB = COUNTRY_PORT_COORDS[imp.iso3];
        if (!pB) continue;
        const syntheticFlow = {
          exporter: exp.iso3,
          importer: imp.iso3,
          commodity: 'crude' as const,
          baselineKt: 100,
          allocatedKt: 100,
          contractKt: 0,
          spotKt: 100,
          leakageKt: 0,
          viaIntermediary: null,
          routeId: `${exp.iso3}-${imp.iso3}-container`,
          bypassUsedId: null,
          landedCostUsdPerTon: 0,
          freightUsdPerTon: 0,
          insuranceUsdPerTon: 0,
          chokepointsTraversed:
            snapshot.chokepoints.suez_canal?.status === 'closed' ||
            snapshot.chokepoints.bab_el_mandeb?.status === 'closed'
              ? ['cape_of_good_hope']
              : [],
          provenance: 'gravity_calibrated' as const,
        };
        const wps = buildFlowWaypoints(syntheticFlow);
        if (wps.length < 2) continue;
        const pts = subdivideSphericalWaypoints(wps, 0.09);
        const { cumDist, totalDist } = computeCumDist(pts);
        const count = Math.min(8, Math.max(2, Math.round(exp.manufacturingExportShare * 6)));
        for (let k = 0; k < count && nextTracks.length < MAX_AGENT_INSTANCES - 200; k++) {
          nextTracks.push({
            points: pts,
            cumDist,
            totalDist,
            spriteBase: k % 3 === 0 ? 'ship_feeder_container' : 'ship_container_ship',
            phaseOffset: ((k / count) + i * 0.13 + j * 0.29) % 1,
            speedRadPerSec: 0.025,
            scaleFactor: 0.9,
            tintHex: 0xffffff,
            isAir: false,
            altitude: 1.005,
            visibleMinZoom: k < 2 ? 1 : 2,
          });
        }
      }
    }

    // 3. Naval patrols & task forces around elevated-risk chokepoints
    for (const cp of Object.values(snapshot.chokepoints)) {
      const patrolCount = cp.status === 'closed' || cp.status === 'restricted' ? 8 : cp.status === 'harassed' ? 5 : 2;
      const [lon, lat] = cp.coordinates;
      const ringWps: RouteWaypoint[] = [];
      const radiusDeg = cp.status === 'open' ? 1.8 : 2.6;
      for (let a = 0; a <= 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        ringWps.push({
          lon: lon + Math.cos(ang) * radiusDeg,
          lat: lat + Math.sin(ang) * (radiusDeg * 0.7),
        });
      }
      const pts = subdivideSphericalWaypoints(ringWps, 0.03);
      const { cumDist, totalDist } = computeCumDist(pts);
      for (let p = 0; p < patrolCount && nextTracks.length < MAX_AGENT_INSTANCES - 100; p++) {
        nextTracks.push({
          points: pts,
          cumDist,
          totalDist,
          spriteBase: p === 0 && cp.riskIndex > 0.3 ? 'ship_carrier' : p % 2 === 0 ? 'ship_destroyer' : 'ship_patrol_boat',
          phaseOffset: p / patrolCount,
          speedRadPerSec: 0.045,
          scaleFactor: p === 0 ? 1.15 : 0.95,
          tintHex: cp.status === 'closed' ? 0xe8e2d0 : 0xffffff,
          isAir: false,
          altitude: 1.009,
          visibleMinZoom: cp.riskIndex > 0.25 ? 0 : 1,
        });
      }
    }

    // 4. Air cargo & military air patrols along high-GDP / high-tension corridors
    const hubs = Object.values(snapshot.countries).slice(0, 12);
    for (let i = 0; i < hubs.length && nextTracks.length < MAX_AGENT_INSTANCES; i++) {
      const a = hubs[i]!;
      const b = hubs[(i + 3) % hubs.length]!;
      const pts = subdivideSphericalWaypoints(
        [
          { lon: a.centroid[0], lat: a.centroid[1] },
          { lon: b.centroid[0], lat: b.centroid[1] },
        ],
        0.09,
      );
      if (pts.length < 2) continue;
      const { cumDist, totalDist } = computeCumDist(pts);
      const isConflictAxis = snapshot.relations.some(
        (r) =>
          ((r.from === a.iso3 && r.to === b.iso3) || (r.from === b.iso3 && r.to === a.iso3)) &&
          (r.currentRung >= 4 || r.atWar),
      );
      for (let k = 0; k < 4 && nextTracks.length < MAX_AGENT_INSTANCES; k++) {
        nextTracks.push({
          points: pts,
          cumDist,
          totalDist,
          spriteBase: isConflictAxis
            ? k % 2 === 0
              ? 'air_fighter'
              : 'air_drone'
            : k % 2 === 0
              ? 'air_cargo'
              : 'air_airliner',
          phaseOffset: (k * 0.25 + i * 0.11) % 1,
          speedRadPerSec: isConflictAxis ? 0.08 : 0.06,
          scaleFactor: 0.92,
          tintHex: isConflictAxis ? 0xd9a441 : 0xe8e2d0,
          isAir: true,
          altitude: 1.028,
          visibleMinZoom: k === 0 ? 0 : 1,
        });
      }
    }

    this.tracks = nextTracks;
    this.activeCount = nextTracks.length;
    this.mesh.count = this.activeCount;
    this.refreshAttributes();
  }

  private refreshAttributes(): void {
    const uvArr = this.uvAttr.array as Float32Array;
    const tintArr = this.tintAttr.array as Float32Array;
    const col = new THREE.Color();

    for (let i = 0; i < this.activeCount; i++) {
      const tr = this.tracks[i]!;
      const spriteId = `${tr.spriteBase}@${this.currentLod}`;
      const rect = this.atlas?.getUVRect(spriteId) ?? this.atlas?.getUVRect(`${tr.spriteBase}@32`);
      if (rect) {
        uvArr[i * 4 + 0] = rect.u0;
        uvArr[i * 4 + 1] = rect.v0;
        uvArr[i * 4 + 2] = rect.u1;
        uvArr[i * 4 + 3] = rect.v1;
      } else {
        uvArr[i * 4 + 0] = 0;
        uvArr[i * 4 + 1] = 0;
        uvArr[i * 4 + 2] = 1;
        uvArr[i * 4 + 3] = 1;
      }

      col.setHex(tr.tintHex);
      tintArr[i * 3 + 0] = col.r;
      tintArr[i * 3 + 1] = col.g;
      tintArr[i * 3 + 2] = col.b;
    }

    this.uvAttr.needsUpdate = true;
    this.tintAttr.needsUpdate = true;
  }

  /**
   * Advances linear motion of all instanced ships/aircraft along their tracks.
   */
  public update(elapsedSec: number, cameraZ: number, zoomTierIdx: number): void {
    if (this.activeCount === 0) return;

    const targetLod: ZoomLod = zoomTierIdx >= 3 ? 64 : zoomTierIdx >= 1 ? 32 : 16;
    if (targetLod !== this.currentLod) {
      this.currentLod = targetLod;
      this.refreshAttributes();
    }
    this.currentZoomTier = zoomTierIdx;

    // Scale sprite size inversely with zoom distance so screen size stays crisp and readable
    const baseSize = THREE.MathUtils.clamp(0.011 * cameraZ, 0.01, 0.036);
    const alphaArr = this.alphaAttr.array as Float32Array;

    for (let i = 0; i < this.activeCount; i++) {
      const tr = this.tracks[i]!;
      if (this.currentZoomTier < tr.visibleMinZoom) {
        alphaArr[i] = 0;
        this.tmpMat.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this.tmpMat);
        continue;
      }

      alphaArr[i] = tr.isAir ? 0.85 : 0.96;
      const u = tr.phaseOffset + (elapsedSec * tr.speedRadPerSec) / tr.totalDist;
      const { pos, dir } = sampleTrack(tr.points, tr.cumDist, tr.totalDist, u);

      // Basis: Z = outward sphere normal, Y = forward heading tangent, X = right
      this.tmpZ.copy(pos).normalize();
      this.tmpY.copy(dir).addScaledVector(this.tmpZ, -dir.dot(this.tmpZ));
      if (this.tmpY.lengthSq() < 1e-10) {
        this.tmpY.set(0, 1, 0);
      } else {
        this.tmpY.normalize();
      }
      this.tmpX.crossVectors(this.tmpY, this.tmpZ).normalize();

      const sz = baseSize * tr.scaleFactor;
      this.tmpMat.makeBasis(this.tmpX, this.tmpY, this.tmpZ);
      this.tmpScale.set(sz, sz, sz);
      this.tmpMat.scale(this.tmpScale);
      this.tmpMat.setPosition(
        pos.x * tr.altitude,
        pos.y * tr.altitude,
        pos.z * tr.altitude,
      );
      this.mesh.setMatrixAt(i, this.tmpMat);
    }

    this.alphaAttr.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
