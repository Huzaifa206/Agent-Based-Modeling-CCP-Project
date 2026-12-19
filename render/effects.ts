import * as THREE from 'three';
import type { CausalEvent, SimSnapshot } from '@sim/types';
import { BYPASS_TERMINALS, COUNTRY_PORT_COORDS } from '@trade/waypoints';
import type { LoadedSpriteAtlas } from './atlas';

const COLORS = {
  ink: 0x14181d,
  bone: 0xe8e2d0,
  parchment: 0xc9c0a4,
  seaTeal: 0x2f6f73,
  signalAmber: 0xd9a441,
  oxblood: 0x8a2b2b,
  verdigris: 0x5b8c6a,
};

function lonLatToVec3(lon: number, lat: number, r = 1): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(r * Math.sin(phi) * Math.cos(theta)),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

interface ImpactPulse {
  mesh: THREE.Mesh;
  startSec: number;
  durationSec: number;
  maxScale: number;
}

interface PortFacilitySpec {
  id: string;
  lon: number;
  lat: number;
  sprite: string;
  label: string;
}

const PORT_FACILITIES: PortFacilitySpec[] = [
  { id: 'ras_tanura', lon: 50.15, lat: 26.65, sprite: 'facility_oil_terminal', label: 'Ras Tanura' },
  { id: 'yanbu', lon: 38.05, lat: 24.08, sprite: 'facility_oil_terminal', label: 'Yanbu Terminal' },
  { id: 'fujairah', lon: 56.36, lat: 25.12, sprite: 'facility_oil_terminal', label: 'Fujairah' },
  { id: 'ras_laffan', lon: 51.55, lat: 25.92, sprite: 'facility_lng_terminal', label: 'Ras Laffan LNG' },
  { id: 'bandar_abbas', lon: 56.28, lat: 27.15, sprite: 'facility_naval_base', label: 'Bandar Abbas' },
  { id: 'shanghai', lon: 121.8, lat: 30.8, sprite: 'facility_container_crane', label: 'Shanghai Port' },
  { id: 'busan', lon: 129.05, lat: 35.08, sprite: 'facility_container_crane', label: 'Busan Terminal' },
  { id: 'yokohama', lon: 139.8, lat: 35.4, sprite: 'facility_refinery', label: 'Tokyo Bay Ref.' },
  { id: 'sabine', lon: -93.85, lat: 29.75, sprite: 'facility_lng_terminal', label: 'Sabine Pass LNG' },
  { id: 'odesa', lon: 30.75, lat: 46.48, sprite: 'facility_grain_elevator', label: 'Odesa Grain' },
  { id: 'mumbai', lon: 72.8, lat: 18.9, sprite: 'facility_refinery', label: 'JNPT / Jamnagar' },
  { id: 'wilhelmshaven', lon: 8.55, lat: 53.55, sprite: 'facility_lng_terminal', label: 'Wilhelmshaven' },
  { id: 'norfolk_air', lon: -76.3, lat: 36.9, sprite: 'facility_air_base', label: 'Atlantic Air Hub' },
];

/**
 * Manages M4/M5 map effects:
 *  - Pipeline bypass lines & status coloring
 *  - Chokepoint closure / harassment exclusion zones & NOTAM markers
 *  - Airspace restriction corridors
 *  - L2 radar sweep rings & conflict strike arcs + impact rings
 *  - L3 port & facility 3/4 oblique billboard sprites
 */
export class EffectsLayer {
  public readonly root = new THREE.Group();
  private readonly bypassGroup = new THREE.Group();
  private readonly exclusionGroup = new THREE.Group();
  private readonly radarGroup = new THREE.Group();
  private readonly strikeGroup = new THREE.Group();
  private readonly pulseGroup = new THREE.Group();
  private readonly facilityGroup = new THREE.Group();

  private atlas: LoadedSpriteAtlas | null = null;
  private pulses: ImpactPulse[] = [];
  private seenEventIds = new Set<string>();
  private lastTick = -1;

  constructor() {
    this.root.add(
      this.bypassGroup,
      this.exclusionGroup,
      this.radarGroup,
      this.strikeGroup,
      this.pulseGroup,
      this.facilityGroup,
    );
  }

  public setAtlas(atlas: LoadedSpriteAtlas): void {
    this.atlas = atlas;
    this.rebuildFacilitySprites();
  }

  private createAtlasBillboard(spriteId: string, scale: number): THREE.Sprite | null {
    if (!this.atlas) return null;
    const rect = this.atlas.getUVRect(spriteId);
    if (!rect) return null;
    const tex = this.atlas.texture.clone();
    tex.needsUpdate = true;
    tex.repeat.set(rect.u1 - rect.u0, rect.v1 - rect.v0);
    // flipY=false: v0 is top row; Three Sprite repeat/offset uses bottom-up in some paths, wait:
    // For SpriteMaterial with flipY=false, offset=(u0, v0) and repeat=(du, dv) maps accurately when v0..v1
    tex.offset.set(rect.u0, rect.v0);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  private rebuildFacilitySprites(): void {
    while (this.facilityGroup.children.length) {
      this.facilityGroup.remove(this.facilityGroup.children[0]!);
    }
    for (const fac of PORT_FACILITIES) {
      const sprite = this.createAtlasBillboard(`${fac.sprite}@64`, 0.036);
      if (sprite) {
        sprite.position.copy(lonLatToVec3(fac.lon, fac.lat, 1.012));
        sprite.userData = { facilityId: fac.id, label: fac.label };
        this.facilityGroup.add(sprite);
      } else {
        const geo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
        const mat = new THREE.MeshBasicMaterial({ color: COLORS.parchment });
        const box = new THREE.Mesh(geo, mat);
        box.position.copy(lonLatToVec3(fac.lon, fac.lat, 1.01));
        this.facilityGroup.add(box);
      }
    }
  }

  private spawnRingPulse(lon: number, lat: number, colorHex: number, nowSec: number, maxScale = 0.08): void {
    const geo = new THREE.RingGeometry(0.65, 1.0, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const pos = lonLatToVec3(lon, lat, 1.014);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().multiplyScalar(2));
    mesh.scale.setScalar(0.008);
    this.pulseGroup.add(mesh);
    this.pulses.push({ mesh, startSec: nowSec, durationSec: 1.5, maxScale });
  }

  public syncFromSnapshot(snapshot: SimSnapshot, elapsedSec: number): void {
    if (snapshot.tick < this.lastTick) {
      this.seenEventIds.clear();
    }
    this.lastTick = snapshot.tick;

    // 1. Pipeline bypass corridors (overland Amber when utilized, muted Teal when idle)
    while (this.bypassGroup.children.length) this.bypassGroup.remove(this.bypassGroup.children[0]!);
    for (const bp of Object.values(snapshot.bypasses)) {
      const term = BYPASS_TERMINALS[bp.id];
      if (!term) continue;
      const active = bp.utilizedWeeklyKt > 10;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const lon = term.origin[0] + (term.dest[0] - term.origin[0]) * t;
        const lat = term.origin[1] + (term.dest[1] - term.origin[1]) * t;
        pts.push(lonLatToVec3(lon, lat, 1.008));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: active ? COLORS.signalAmber : COLORS.seaTeal,
        transparent: true,
        opacity: active ? 0.95 : 0.35,
      });
      this.bypassGroup.add(new THREE.Line(geo, mat));
    }

    // 2. Chokepoint closure / restriction hatched exclusion polygons & NOTAM sprites
    while (this.exclusionGroup.children.length) this.exclusionGroup.remove(this.exclusionGroup.children[0]!);
    while (this.radarGroup.children.length) this.radarGroup.remove(this.radarGroup.children[0]!);

    for (const cp of Object.values(snapshot.chokepoints)) {
      const [lon, lat] = cp.coordinates;
      const center = lonLatToVec3(lon, lat, 1.009);

      if (cp.status !== 'open') {
        const color = cp.status === 'closed' ? COLORS.oxblood : COLORS.signalAmber;
        const radius = cp.status === 'closed' ? 0.055 : 0.04;

        // Dashed exclusion perimeter + crosshatch ring
        const ringGeo = new THREE.RingGeometry(radius * 0.85, radius, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.copy(center);
        ring.lookAt(center.clone().multiplyScalar(2));
        this.exclusionGroup.add(ring);

        // Airspace NOTAM hatched corridor box for restricted seas/straits
        const corPts: THREE.Vector3[] = [];
        for (let k = -2; k <= 2; k++) {
          corPts.push(lonLatToVec3(lon - 3.0, lat + k * 0.9, 1.016));
          corPts.push(lonLatToVec3(lon + 3.0, lat + k * 0.9, 1.016));
        }
        const hatchGeo = new THREE.BufferGeometry().setFromPoints(corPts);
        const hatchMat = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.45,
        });
        this.exclusionGroup.add(new THREE.LineSegments(hatchGeo, hatchMat));

        const iconName = cp.status === 'closed' ? 'icon_closure@32' : 'icon_notam@32';
        const billboard = this.createAtlasBillboard(iconName, 0.036);
        if (billboard) {
          billboard.position.copy(lonLatToVec3(lon, lat, 1.032));
          this.exclusionGroup.add(billboard);
        }
      }

      // L2 naval radar sweep ring around strategic chokepoints
      const radarGeo = new THREE.RingGeometry(0.068, 0.071, 32);
      const radarMat = new THREE.MeshBasicMaterial({
        color: cp.status === 'closed' ? COLORS.oxblood : COLORS.verdigris,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const radar = new THREE.Mesh(radarGeo, radarMat);
      radar.position.copy(lonLatToVec3(lon, lat, 1.007));
      radar.lookAt(radar.position.clone().multiplyScalar(2));
      this.radarGroup.add(radar);
    }

    // 3. Conflict / Strike Bezier arcs + expanding rings for new events
    while (this.strikeGroup.children.length) this.strikeGroup.remove(this.strikeGroup.children[0]!);
    const recentConflicts = snapshot.recentEvents
      .filter((e: CausalEvent) => (e.category === 'conflict' || e.category === 'shock') && e.tick >= snapshot.tick - 2)
      .slice(-8);

    for (const ev of recentConflicts) {
      if (ev.actor && ev.target) {
        const cA = snapshot.countries[ev.actor]?.centroid ?? COUNTRY_PORT_COORDS[ev.actor];
        const cB = snapshot.countries[ev.target]?.centroid ?? COUNTRY_PORT_COORDS[ev.target];
        if (cA && cB) {
          const p0 = lonLatToVec3(cA[0], cA[1], 1.01);
          const p2 = lonLatToVec3(cB[0], cB[1], 1.01);
          const mid = p0.clone().add(p2).normalize().multiplyScalar(1.22);
          const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
          const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
          const mat = new THREE.LineBasicMaterial({
            color: COLORS.oxblood,
            transparent: true,
            opacity: 0.85,
          });
          this.strikeGroup.add(new THREE.Line(geo, mat));
        }
      }

      if (!this.seenEventIds.has(ev.id)) {
        this.seenEventIds.add(ev.id);
        if (ev.chokepointId && snapshot.chokepoints[ev.chokepointId]) {
          const [lon, lat] = snapshot.chokepoints[ev.chokepointId]!.coordinates;
          this.spawnRingPulse(lon, lat, COLORS.oxblood, elapsedSec, 0.11);
        } else if (ev.target && snapshot.countries[ev.target]) {
          const [lon, lat] = snapshot.countries[ev.target]!.centroid;
          this.spawnRingPulse(lon, lat, COLORS.oxblood, elapsedSec, 0.09);
        }
      }
    }
  }

  public update(elapsedSec: number, zoomTierIdx: number): void {
    // Semantic zoom visibility
    this.bypassGroup.visible = true;
    this.exclusionGroup.visible = true;
    this.radarGroup.visible = zoomTierIdx >= 1;
    this.strikeGroup.visible = zoomTierIdx >= 1;
    this.facilityGroup.visible = zoomTierIdx >= 2;

    // Gentle ease-out animation for impact rings (event state changes only)
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i]!;
      const t = (elapsedSec - p.startSec) / p.durationSec;
      if (t >= 1) {
        this.pulseGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.pulses.splice(i, 1);
      } else {
        const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
        p.mesh.scale.setScalar(0.01 + eased * p.maxScale);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }
  }

  public dispose(): void {
    for (const grp of [this.bypassGroup, this.exclusionGroup, this.radarGroup, this.strikeGroup, this.pulseGroup, this.facilityGroup]) {
      while (grp.children.length) grp.remove(grp.children[0]!);
    }
  }
}
