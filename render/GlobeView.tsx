import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { CountryState, SimSnapshot } from '@sim/types';
import { buildFlowWaypoints } from '@trade/waypoints';
import type { ZoomTier } from '@ui/ScenarioPicker';
import { audioEngine, type AmbientZone } from '@audio/engine';
import { loadSpriteAtlas } from './atlas';
import { createGlobeLandLayer, type GlobeLandLayer } from './land';
import { InstancedAgentLayer } from './agents';
import { EffectsLayer } from './effects';

interface GlobeProps {
  snapshot: SimSnapshot | null;
  onSelectCountry: (iso3: string | null) => void;
  onSelectChokepoint: (id: string | null) => void;
  onZoomTierChange?: (tier: ZoomTier) => void;
  selectedCountry: string | null;
  focusTarget?: { lon: number; lat: number; cameraZ?: number; nonce: number } | null;
}

const COLORS = {
  ink: 0x14181d,
  slate: 0x1b2026,
  bone: 0xe8e2d0,
  parchment: 0xc9c0a4,
  seaTeal: 0x2f6f73,
  seaTealLight: 0x448c90,
  signalAmber: 0xd9a441,
  oxblood: 0x8a2b2b,
  verdigris: 0x5b8c6a,
};

function stressColorHex(stress: number, atWar: boolean): string {
  if (atWar) return '#8a2b2b';
  if (stress > 0.7) return '#d9a441';
  if (stress > 0.35) return '#b59a5b';
  return '#c9c0a4';
}

function stressColorNum(stress: number, atWar: boolean): number {
  if (atWar) return COLORS.oxblood;
  if (stress > 0.7) return COLORS.signalAmber;
  if (stress > 0.35) return 0xb59a5b;
  return COLORS.parchment;
}

function countryStressIndex(country: CountryState): number {
  const unmetTotal =
    country.unmetDemandWeekly.crude / Math.max(1, country.baselineDemandWeekly.crude) +
    country.unmetDemandWeekly.lng / Math.max(1, country.baselineDemandWeekly.lng) +
    country.unmetDemandWeekly.grain / Math.max(1, country.baselineDemandWeekly.grain);
  const stabilityNorm = 1 - country.stability / 100;
  return Math.min(1, (unmetTotal / 3) * 0.6 + stabilityNorm * 0.4);
}

function lonLatToXYZ(lon: number, lat: number, r = 1): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return [
    -(r * Math.sin(phi) * Math.cos(theta)),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  ];
}

function localVecToLonLat(v: THREE.Vector3): [number, number] {
  const n = v.clone().normalize();
  const phi = Math.acos(THREE.MathUtils.clamp(n.y, -1, 1));
  const lat = 90 - (phi * 180) / Math.PI;
  let theta = Math.atan2(n.z, -n.x);
  if (theta < 0) theta += Math.PI * 2;
  const lon = (theta * 180) / Math.PI - 180;
  return [lon, lat];
}

function cameraZoomToTier(z: number): { tier: ZoomTier; idx: number } {
  if (z < 1.22) return { tier: 'L3 PORT', idx: 3 };
  if (z < 1.55) return { tier: 'L2 THEATRE', idx: 2 };
  if (z < 2.05) return { tier: 'L1 REGION', idx: 1 };
  return { tier: 'L0 GLOBAL', idx: 0 };
}

function resolveAmbientZone(
  zoomIdx: number,
  lon: number,
  lat: number,
  nearCountry: string | null,
): AmbientZone {
  if (zoomIdx >= 3) return 'port';
  if (zoomIdx === 0) return 'ocean';
  if (lat > 65 || lat < -60) return 'polar';
  if (lon >= 34 && lon <= 62 && lat >= 14 && lat <= 35) return 'desert';
  if (nearCountry === 'USA' || nearCountry === 'DEU' || nearCountry === 'JPN' || nearCountry === 'KOR' || nearCountry === 'CHN') {
    return zoomIdx >= 2 ? 'industrial' : 'urban';
  }
  if (nearCountry) return 'coast';
  return 'ocean';
}

function polylineArcFromWaypoints(
  ptsLonLat: Array<{ lon: number; lat: number }>,
  lift = 1.008,
): Float32Array {
  if (ptsLonLat.length < 2) return new Float32Array(0);
  const out: number[] = [];
  for (let i = 0; i < ptsLonLat.length - 1; i++) {
    const a = ptsLonLat[i]!;
    const b = ptsLonLat[i + 1]!;
    const v1 = new THREE.Vector3(...lonLatToXYZ(a.lon, a.lat, 1));
    const v2 = new THREE.Vector3(...lonLatToXYZ(b.lon, b.lat, 1));
    const segs = Math.max(8, Math.ceil(v1.angleTo(v2) * 28));
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const v = v1.clone().lerp(v2, t).normalize().multiplyScalar(lift + Math.sin(Math.PI * t) * 0.012);
      out.push(v.x, v.y, v.z);
    }
  }
  const last = ptsLonLat[ptsLonLat.length - 1]!;
  const vl = new THREE.Vector3(...lonLatToXYZ(last.lon, last.lat, lift));
  out.push(vl.x, vl.y, vl.z);
  return new Float32Array(out);
}

export const GlobeView: React.FC<GlobeProps> = ({
  snapshot,
  onSelectCountry,
  onSelectChokepoint,
  onZoomTierChange,
  selectedCountry,
  focusTarget,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const globeGroupRef = useRef<THREE.Group | null>(null);
  const landLayerRef = useRef<GlobeLandLayer | null>(null);
  const agentLayerRef = useRef<InstancedAgentLayer | null>(null);
  const effectsLayerRef = useRef<EffectsLayer | null>(null);
  const countryPinsRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const arcGroupRef = useRef<THREE.Group | null>(null);
  const cpGroupRef = useRef<THREE.Group | null>(null);
  const rafRef = useRef<number>(0);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());

  const isDragging = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });
  const lastZoomTierIdx = useRef<number>(-1);
  const lastAmbientZone = useRef<AmbientZone>('ocean');

  // Smooth ease-in-out camera focus tween
  const tweenRef = useRef<{
    active: boolean;
    startTime: number;
    durationSec: number;
    fromRotX: number;
    fromRotY: number;
    fromZ: number;
    toRotX: number;
    toRotY: number;
    toZ: number;
  }>({
    active: false,
    startTime: 0,
    durationSec: 0.55,
    fromRotX: 0,
    fromRotY: 0,
    fromZ: 2.4,
    toRotX: 0,
    toRotY: 0,
    toZ: 2.4,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setClearColor(COLORS.ink);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth / mount.clientHeight, 0.01, 100);
    camera.position.set(0, 0, 2.35);
    cameraRef.current = camera;

    scene.add(new THREE.AmbientLight(0xe8e2d0, 0.72));
    const dirLight = new THREE.DirectionalLight(0xe8e2d0, 0.55);
    dirLight.position.set(-2, 3, 2);
    scene.add(dirLight);

    // Rotatable globe group — start centered on Strait of Hormuz / Indian Ocean
    const globeGroup = new THREE.Group();
    globeGroup.rotation.x = 24 * (Math.PI / 180);
    globeGroup.rotation.y = -(52 + 90) * (Math.PI / 180);
    globeGroupRef.current = globeGroup;
    scene.add(globeGroup);

    // Natural Earth textured globe sphere
    const landLayer = createGlobeLandLayer();
    landLayerRef.current = landLayer;
    const earthGeo = new THREE.SphereGeometry(1.0, 72, 72);
    const earthMat = new THREE.MeshLambertMaterial({ map: landLayer.texture });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);
    globeGroup.add(landLayer.borderLines);
    globeGroup.add(landLayer.coastLines);

    // Graticule (15-degree subtle cartographic lines)
    const gratMat = new THREE.LineBasicMaterial({ color: 0x2a313a, transparent: true, opacity: 0.35 });
    for (let lat = -75; lat <= 75; lat += 15) {
      const pts: THREE.Vector3[] = [];
      for (let lon = -180; lon <= 180; lon += 4) {
        pts.push(new THREE.Vector3(...lonLatToXYZ(lon, lat, 1.0004)));
      }
      globeGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gratMat));
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const pts: THREE.Vector3[] = [];
      for (let lat = -90; lat <= 90; lat += 4) {
        pts.push(new THREE.Vector3(...lonLatToXYZ(lon, lat, 1.0004)));
      }
      globeGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gratMat));
    }

    // Trade arcs
    const arcGroup = new THREE.Group();
    arcGroupRef.current = arcGroup;
    globeGroup.add(arcGroup);

    // Country centroid pins (subtle cartographic markers for crisp target feedback)
    const countryPinGroup = new THREE.Group();
    globeGroup.add(countryPinGroup);
    const pinGeo = new THREE.SphereGeometry(0.011, 10, 10);
    const pinMap = new Map<string, THREE.Mesh>();
    const seedPins: Array<[string, number, number]> = [
      ['USA', -98.5, 39.8],
      ['CHN', 104.2, 35.9],
      ['SAU', 45.1, 23.9],
      ['ARE', 54.3, 24.3],
      ['QAT', 51.2, 25.3],
      ['IRN', 53.7, 32.4],
      ['JPN', 138.3, 36.2],
      ['KOR', 127.8, 36.5],
      ['IND', 78.9, 20.6],
      ['DEU', 10.4, 51.2],
      ['RUS', 95.0, 61.5],
      ['UKR', 31.2, 48.4],
    ];
    for (const [iso3, lon, lat] of seedPins) {
      const mat = new THREE.MeshBasicMaterial({ color: COLORS.parchment });
      const mesh = new THREE.Mesh(pinGeo, mat);
      const [x, y, z] = lonLatToXYZ(lon, lat, 1.008);
      mesh.position.set(x, y, z);
      mesh.userData = { iso3 };
      countryPinGroup.add(mesh);
      pinMap.set(iso3, mesh);
    }
    countryPinsRef.current = pinMap;

    // Chokepoint markers
    const cpGroup = new THREE.Group();
    cpGroupRef.current = cpGroup;
    globeGroup.add(cpGroup);

    // M4/M5 Effects & Instanced Ships/Aircraft
    const effectsLayer = new EffectsLayer();
    effectsLayerRef.current = effectsLayer;
    globeGroup.add(effectsLayer.root);

    const agentLayer = new InstancedAgentLayer();
    agentLayerRef.current = agentLayer;
    globeGroup.add(agentLayer.mesh);

    loadSpriteAtlas()
      .then((atlas) => {
        agentLayer.setAtlas(atlas);
        effectsLayer.setAtlas(atlas);
      })
      .catch((err) => {
        console.warn('[GlobeView] Failed to load sprite atlas:', err);
      });

    // ---- Interaction ----
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onMouseDown = (e: MouseEvent) => {
      isDragging.current = false;
      tweenRef.current.active = false;
      prevMouse.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - prevMouse.current.x;
      const dy = e.clientY - prevMouse.current.y;
      if (e.buttons === 1 && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        isDragging.current = true;
        const speed = 0.004 * Math.min(1, (camera.position.z - 0.9) * 0.7);
        globeGroup.rotation.y += dx * speed;
        globeGroup.rotation.x += dy * speed;
        globeGroup.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, globeGroup.rotation.x));
      }
      prevMouse.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = (e: MouseEvent) => {
      if (isDragging.current) return;
      const rect = mount.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      // 1. Chokepoint marker hit first (small targets over water)
      const cpHits = raycaster.intersectObjects(cpGroup.children, false);
      if (cpHits.length > 0) {
        const { chokepointId } = cpHits[0]!.object.userData as { chokepointId: string };
        onSelectChokepoint(chokepointId);
        return;
      }

      // 2. Country centroid pin hit
      const pinHits = raycaster.intersectObjects(countryPinGroup.children, false);
      if (pinHits.length > 0) {
        const { iso3 } = pinHits[0]!.object.userData as { iso3: string };
        onSelectCountry(iso3);
        return;
      }

      // 3. Natural Earth country polygon hit on globe surface
      const earthHits = raycaster.intersectObject(earthMesh, false);
      if (earthHits.length > 0) {
        const localPt = globeGroup.worldToLocal(earthHits[0]!.point.clone());
        const [lon, lat] = localVecToLonLat(localPt);
        const iso3 = landLayer.hitTestCountry(lon, lat);
        onSelectCountry(iso3);
      } else {
        onSelectCountry(null);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      tweenRef.current.active = false;
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + e.deltaY * 0.0014, 1.08, 4.5);
    };

    mount.addEventListener('mousedown', onMouseDown);
    mount.addEventListener('mousemove', onMouseMove);
    mount.addEventListener('mouseup', onMouseUp);
    mount.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!mount) return;
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);

    // ---- Render Loop ----
    const animate = () => {
      rafRef.current = requestAnimationFrame(animate);
      const elapsedSec = clockRef.current.getElapsedTime();

      // Camera focus ease-in-out tween
      const tw = tweenRef.current;
      if (tw.active) {
        const rawT = Math.min(1, (elapsedSec - tw.startTime) / tw.durationSec);
        const eased = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        globeGroup.rotation.x = THREE.MathUtils.lerp(tw.fromRotX, tw.toRotX, eased);
        globeGroup.rotation.y = THREE.MathUtils.lerp(tw.fromRotY, tw.toRotY, eased);
        camera.position.z = THREE.MathUtils.lerp(tw.fromZ, tw.toZ, eased);
        if (rawT >= 1) tw.active = false;
      }

      // Semantic zoom detection + audio ambient zone crossfade
      const { tier, idx } = cameraZoomToTier(camera.position.z);
      if (idx !== lastZoomTierIdx.current) {
        lastZoomTierIdx.current = idx;
        onZoomTierChange?.(tier);
      }

      // Determine coordinate currently facing camera (+Z in world space)
      const camCenterLocal = globeGroup.worldToLocal(new THREE.Vector3(0, 0, 1));
      const [cLon, cLat] = localVecToLonLat(camCenterLocal);
      const underIso = landLayer.hitTestCountry(cLon, cLat);
      const nextZone = resolveAmbientZone(idx, cLon, cLat, underIso);
      if (nextZone !== lastAmbientZone.current) {
        lastAmbientZone.current = nextZone;
        audioEngine.crossfadeToZone(nextZone, 500);
      }

      // Scale pins slightly at deep zoom so they don't obstruct port details
      const pinScaleBase = idx >= 2 ? 0.55 : 1.0;
      countryPinsRef.current.forEach((pin) => {
        const base = (pin.userData.baseScale as number | undefined) ?? 1.0;
        pin.scale.setScalar(base * pinScaleBase);
      });

      agentLayer.update(elapsedSec, camera.position.z, idx);
      effectsLayer.update(elapsedSec, idx);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafRef.current);
      mount.removeEventListener('mousedown', onMouseDown);
      mount.removeEventListener('mousemove', onMouseMove);
      mount.removeEventListener('mouseup', onMouseUp);
      mount.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      landLayer.dispose();
      agentLayer.dispose();
      effectsLayer.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  // Trigger smooth camera focus tween when focusTarget changes
  useEffect(() => {
    if (!focusTarget || !globeGroupRef.current || !cameraRef.current) return;
    const g = globeGroupRef.current;
    const cam = cameraRef.current;
    const targetRotY = -((focusTarget.lon + 90) * Math.PI) / 180;
    const targetRotX = (focusTarget.lat * Math.PI) / 180;

    // Shortest angular delta for Y
    let dy = (targetRotY - g.rotation.y) % (Math.PI * 2);
    if (dy > Math.PI) dy -= Math.PI * 2;
    if (dy < -Math.PI) dy += Math.PI * 2;

    tweenRef.current = {
      active: true,
      startTime: clockRef.current.getElapsedTime(),
      durationSec: 0.55,
      fromRotX: g.rotation.x,
      fromRotY: g.rotation.y,
      fromZ: cam.position.z,
      toRotX: THREE.MathUtils.clamp(targetRotX, -Math.PI / 2, Math.PI / 2),
      toRotY: g.rotation.y + dy,
      toZ: focusTarget.cameraZ ?? Math.min(cam.position.z, 1.42),
    };
  }, [focusTarget]);

  // Update map colors, waypoint arcs, agents, and effects when snapshot or selection changes
  useEffect(() => {
    if (!snapshot) return;
    const landLayer = landLayerRef.current;
    const pinMap = countryPinsRef.current;
    const arcGroup = arcGroupRef.current;
    const cpGroup = cpGroupRef.current;
    const agentLayer = agentLayerRef.current;
    const effectsLayer = effectsLayerRef.current;

    const colorMap: Record<string, string> = {};
    for (const [iso3, country] of Object.entries(snapshot.countries)) {
      const isAtWar = snapshot.relations.some((r) => (r.from === iso3 || r.to === iso3) && r.atWar);
      const stress = countryStressIndex(country);
      const isSelected = iso3 === selectedCountry;
      colorMap[iso3] = isSelected ? '#448c90' : stressColorHex(stress, isAtWar);

      const pin = pinMap.get(iso3);
      if (pin) {
        (pin.material as THREE.MeshBasicMaterial).color.setHex(
          isSelected ? COLORS.seaTealLight : stressColorNum(stress, isAtWar),
        );
        pin.userData.baseScale = isSelected ? 1.4 : 0.9 + stress * 0.35;
      }
    }
    landLayer?.updateCountryColors(colorMap, selectedCountry);

    // Maritime waypoint trade arcs
    if (arcGroup) {
      while (arcGroup.children.length) arcGroup.remove(arcGroup.children[0]!);

      const crudeFlows = snapshot.flows
        .filter((f) => f.commodity === 'crude' && f.allocatedKt > 40)
        .sort((a, b) => b.allocatedKt - a.allocatedKt)
        .slice(0, 24);
      const maxCrude = crudeFlows[0]?.allocatedKt ?? 1;

      for (const flow of crudeFlows) {
        const wps = buildFlowWaypoints(flow);
        const pts = polylineArcFromWaypoints(wps, 1.005);
        if (pts.length === 0) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
        const t = flow.allocatedKt / maxCrude;
        const mat = new THREE.LineBasicMaterial({
          color: flow.bypassUsedId ? COLORS.signalAmber : COLORS.seaTeal,
          transparent: true,
          opacity: 0.25 + t * 0.5,
        });
        arcGroup.add(new THREE.Line(geo, mat));
      }

      const lngFlows = snapshot.flows
        .filter((f) => f.commodity === 'lng' && f.allocatedKt > 18)
        .sort((a, b) => b.allocatedKt - a.allocatedKt)
        .slice(0, 14);

      for (const flow of lngFlows) {
        const wps = buildFlowWaypoints(flow);
        const pts = polylineArcFromWaypoints(wps, 1.007);
        if (pts.length === 0) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
        const mat = new THREE.LineBasicMaterial({
          color: COLORS.signalAmber,
          transparent: true,
          opacity: 0.32,
        });
        arcGroup.add(new THREE.Line(geo, mat));
      }
    }

    // Chokepoint markers
    if (cpGroup) {
      while (cpGroup.children.length) cpGroup.remove(cpGroup.children[0]!);
      const markerGeo = new THREE.OctahedronGeometry(0.013, 0);
      for (const cp of Object.values(snapshot.chokepoints)) {
        const color =
          cp.status === 'closed'
            ? COLORS.oxblood
            : cp.status === 'restricted' || cp.status === 'harassed'
              ? COLORS.signalAmber
              : COLORS.verdigris;
        const mat = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(markerGeo, mat);
        const [x, y, z] = lonLatToXYZ(cp.coordinates[0], cp.coordinates[1], 1.015);
        mesh.position.set(x, y, z);
        mesh.userData = { chokepointId: cp.id };
        cpGroup.add(mesh);
      }
    }

    // Sync instanced fleet + effects
    agentLayer?.syncFromSnapshot(snapshot);
    effectsLayer?.syncFromSnapshot(snapshot, clockRef.current.getElapsedTime());
  }, [snapshot, selectedCountry]);

  return (
    <div
      ref={mountRef}
      data-testid="globe-canvas-container"
      style={{ width: '100%', height: '100%', cursor: 'grab', userSelect: 'none' }}
    />
  );
};
