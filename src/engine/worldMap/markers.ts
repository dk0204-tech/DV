import * as THREE from 'three';
import type { Mission, MissionId } from '../../data/events';
import { ARRIVAL, BRIDGE, LEVELS, WORLD_SPOTS } from './layout';
import { dashTexture, glowTexture, markerLabelTexture } from './textures';

const BASE_Y: Record<MissionId, number> = {
  workshops: 0.6,
  speakers: 0.6,
  hackathons: 0.7,
  internships: 0.64,
};

export interface MarkerSystem {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  setSelected: (id: MissionId | null) => void;
  setFilter: (id: MissionId | null) => void;
  setHover: (id: MissionId | null) => void;
  update: (
    time: number,
    dt: number,
    motion: boolean,
    narrow: boolean,
    camera: THREE.PerspectiveCamera,
    viewHeight: number,
  ) => void;
  dispose: () => void;
}

interface MarkerRig {
  id: MissionId;
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  crystalY: number;
  stemMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  pulse: THREE.Mesh;
  pulseMat: THREE.MeshBasicMaterial;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  label: THREE.Sprite;
  labelMat: THREE.SpriteMaterial;
  labelAspect: number;
  hit: THREE.Mesh;
  phase: number;
  hover: number;
  selected: number;
  dim: number;
  targetHover: number;
  targetSelected: number;
  targetDim: number;
  disposables: Array<{ dispose: () => void }>;
}

function crystalGeometry(shape: string): THREE.BufferGeometry {
  switch (shape) {
    case 'diamond':
      return new THREE.OctahedronGeometry(1.95, 0);
    case 'gem':
      return new THREE.IcosahedronGeometry(1.75, 0);
    case 'cube':
      return new THREE.BoxGeometry(2.35, 2.35, 2.35);
    default:
      return new THREE.ConeGeometry(1.9, 2.7, 6);
  }
}

export function createMarkers(missions: Mission[], accentColor: (hex: string) => THREE.Color = (hex) => new THREE.Color(hex)): MarkerSystem {
  const group = new THREE.Group();
  group.name = 'destination-markers';
  const hitMeshes: THREE.Mesh[] = [];
  const rigs: MarkerRig[] = [];
  const glow = glowTexture();
  const pedestalGeo = new THREE.CylinderGeometry(2.35, 2.78, 0.24, 28);
  const ringGeo = new THREE.TorusGeometry(2.0, 0.09, 6, 36);
  ringGeo.rotateX(Math.PI / 2);
  const pulseGeo = new THREE.RingGeometry(2.72, 3.02, 44);
  pulseGeo.rotateX(-Math.PI / 2);
  const hitGeo = new THREE.SphereGeometry(7.0, 10, 8);

  missions.forEach((m, index) => {
    const spot = WORLD_SPOTS[m.id];
    const accent = accentColor(m.accent);
    const disposables: Array<{ dispose: () => void }> = [];

    const g = new THREE.Group();
    g.name = `marker-${m.id}`;
    g.position.set(spot.x, BASE_Y[m.id], spot.z);
    g.scale.setScalar(1.42);

    // pedestal + accent ring + pulse ring
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x141726,
      roughness: 0.4,
      metalness: 0.55,
      envMapIntensity: 0.8,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = 0.12;
    pedestal.castShadow = true;
    g.add(pedestal);

    const ringMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9, toneMapped: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.275;
    g.add(ring);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const pulse = new THREE.Mesh(pulseGeo, pulseMat);
    pulse.position.y = 0.07;
    pulse.renderOrder = 2;
    g.add(pulse);

    // stem
    const stemGeo = new THREE.CylinderGeometry(0.1, 0.2, spot.stem, 8);
    const stemMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1c1f2c),
      emissive: accent,
      emissiveIntensity: 0.8,
      roughness: 0.4,
      metalness: 0.3,
      transparent: true,
      opacity: 0.9,
    });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.28 + spot.stem / 2;
    stem.castShadow = true;
    g.add(stem);

    // crystal
    const crystalMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.25,
      envMapIntensity: 1.2,
    });
    const crystalGeo = crystalGeometry(spot.shape);
    const crystalY = 0.32 + spot.stem + 1.35;
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = crystalY;
    crystal.rotation.y = index * 0.7;
    crystal.castShadow = true;
    g.add(crystal);

    // halo
    const haloMat = new THREE.SpriteMaterial({
      map: glow,
      color: accent,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = crystalY;
    halo.scale.setScalar(10.5);
    halo.renderOrder = 5;
    g.add(halo);

    // label
    const label = markerLabelTexture(m.number, m.shortName, m.accent);
    const labelMat = new THREE.SpriteMaterial({
      map: label.texture,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.position.y = crystalY + 4.4;
    labelSprite.scale.set(4.1 * label.aspect, 4.1, 1);
    labelSprite.renderOrder = 20;
    g.add(labelSprite);

    // invisible pick sphere
    const hitMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      transparent: true,
      opacity: 0,
    });
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = 0.3 + spot.stem * 0.55;
    hit.userData.missionId = m.id;
    hit.name = `marker-hit-${m.id}`;
    g.add(hit);
    hitMeshes.push(hit);

    disposables.push(
      pedestalMat,
      ringMat,
      pulseMat,
      stemGeo,
      stemMat,
      crystalMat,
      crystalGeo,
      haloMat,
      labelMat,
      label.texture,
      hitMat,
    );

    group.add(g);
    rigs.push({
      id: m.id,
      group: g,
      crystal,
      crystalMat,
      crystalY,
      stemMat,
      ringMat,
      pulse,
      pulseMat,
      halo,
      haloMat,
      label: labelSprite,
      labelMat,
      labelAspect: label.aspect,
      hit,
      phase: index * 1.37,
      hover: 0,
      selected: 0,
      dim: 0,
      targetHover: 0,
      targetSelected: 0,
      targetDim: 0,
      disposables,
    });
  });

  const shared: Array<{ dispose: () => void }> = [glow, pedestalGeo, ringGeo, pulseGeo, hitGeo];

  return {
    group,
    hitMeshes,
    setSelected(id) {
      for (const r of rigs) r.targetSelected = r.id === id ? 1 : 0;
    },
    setFilter(id) {
      for (const r of rigs) r.targetDim = id && r.id !== id ? 1 : 0;
    },
    setHover(id) {
      for (const r of rigs) r.targetHover = r.id === id ? 1 : 0;
    },
    update(time, dt, motion, narrow, camera, viewHeight) {
      const k = motion ? 1 - Math.exp(-Math.min(dt, 0.05) * 9) : 1;
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      for (const r of rigs) {
        r.hover += (r.targetHover - r.hover) * k;
        r.selected += (r.targetSelected - r.selected) * k;
        r.dim += (r.targetDim - r.dim) * k;

        const emphasis = Math.max(0.52, 1 + r.selected * 0.34 + r.hover * 0.2 - r.dim * 0.34);
        r.crystal.scale.setScalar(emphasis);
        const bob = motion ? Math.sin(time * 1.35 + r.phase) * 0.3 * (1 - r.dim * 0.6) : 0;
        r.crystal.position.y = r.crystalY + bob;
        if (motion) {
          r.crystal.rotation.y += dt * (0.55 + r.selected * 1.2 + r.hover * 0.6) * (1 - r.dim * 0.8);
        }
        r.crystalMat.emissiveIntensity = 0.95 + r.selected * 0.65 + r.hover * 0.45 - r.dim * 0.6;
        r.halo.position.y = r.crystalY + bob;
        r.haloMat.opacity = (0.4 + r.selected * 0.35 + r.hover * 0.3) * (1 - r.dim * 0.7);
        r.halo.scale.setScalar(10.5 + r.selected * 4 + r.hover * 2);
        r.stemMat.opacity = 0.9 - r.dim * 0.6;
        r.stemMat.emissiveIntensity = 0.8 + r.selected * 0.8 + r.hover * 0.3 - r.dim * 0.55;
        r.ringMat.opacity = 0.9 - r.dim * 0.68;

        const pulseVisible = r.dim < 0.6 || r.selected > 0.5;
        r.pulse.visible = pulseVisible;
        if (pulseVisible) {
          if (motion) {
            const frac = (time * 0.45 + r.phase * 0.37) % 1;
            r.pulse.scale.setScalar(1 + frac * 1.7);
            r.pulseMat.opacity = (1 - frac) * (r.selected > 0.5 ? 0.62 : 0.36) * (1 - r.dim * 0.7);
          } else {
            r.pulse.scale.setScalar(1.3);
            r.pulseMat.opacity = 0.28 * (1 - r.dim * 0.75);
          }
        }

        const focused = r.selected > 0.35 || r.hover > 0.35;
        const showLabel = !narrow || focused;
        r.label.visible = showLabel;
        if (showLabel) {
          // Keep labels at a steady, legible screen size at any zoom level.
          const wx = r.group.position.x - camera.position.x;
          const wy = r.group.position.y + r.crystalY - camera.position.y;
          const wz = r.group.position.z - camera.position.z;
          const dist = Math.sqrt(wx * wx + wy * wy + wz * wz);
          const worldPerPx = (2 * dist * tanHalf) / Math.max(1, viewHeight);
          const pxHeight = (narrow ? 24 : 21) * (1 + r.selected * 0.14 + r.hover * 0.06) * (1 - r.dim * 0.08);
          // The marker group is scaled 1.42, so divide to get the local sprite size.
          const hWorld = (pxHeight * worldPerPx) / 1.42;
          r.label.scale.set(hWorld * r.labelAspect, hWorld, 1);
          r.label.position.y = r.crystalY + 2.0 + hWorld * 0.62 + bob * 0.4;
          r.labelMat.opacity = 0.95 * (1 - r.dim * 0.76);
        }
      }
    },
    dispose() {
      for (const r of rigs) for (const d of r.disposables) d.dispose();
      for (const d of shared) d.dispose();
      rigs.length = 0;
      hitMeshes.length = 0;
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Visual route along the road grid                                          */
/* -------------------------------------------------------------------------- */

export interface RouteSystem {
  group: THREE.Group;
  update: (dt: number, motion: boolean) => void;
  dispose: () => void;
}

function waypointsFor(id: MissionId): Array<[number, number, number]> {
  const R = LEVELS.road + 0.15;
  const G = LEVELS.block + 0.18;
  const BT = BRIDGE.top + 0.13;
  switch (id) {
    case 'workshops':
      return [
        [ARRIVAL.x, R, ARRIVAL.z],
        [-46, R, 72],
        [-46, R, 16],
        [-60, R, 16],
        [WORLD_SPOTS.workshops.x, G, WORLD_SPOTS.workshops.z + 3.1],
      ];
    case 'speakers':
      return [
        [ARRIVAL.x, R, ARRIVAL.z],
        [10, R, -38],
        [24, R, -38],
        [WORLD_SPOTS.speakers.x, G, WORLD_SPOTS.speakers.z + 3.1],
      ];
    case 'hackathons':
      return [
        [ARRIVAL.x, R, ARRIVAL.z],
        [10, R, -12],
        [64, R, -12],
        [BRIDGE.x0, R, BRIDGE.z],
        [BRIDGE.rampUp, BT, BRIDGE.z],
        [BRIDGE.rampDown, BT, BRIDGE.z],
        [BRIDGE.x1, G, BRIDGE.z],
        [91.5, G, -11.3],
        [WORLD_SPOTS.hackathons.x - 2.45, G, WORLD_SPOTS.hackathons.z - 1.8],
      ];
    default:
      return [
        [ARRIVAL.x, R, ARRIVAL.z],
        [10, R, 46],
        [-4, R, 46],
        [WORLD_SPOTS.internships.x, G, WORLD_SPOTS.internships.z + 3.1],
      ];
  }
}

interface RouteSamples {
  pts: THREE.Vector3[];
  cum: number[];
  total: number;
}

function buildSamples(points: Array<[number, number, number]>, radius: number): RouteSamples {
  const P = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const out: THREE.Vector3[] = [];
  const push = (v: THREE.Vector3) => {
    if (out.length === 0 || out[out.length - 1].distanceToSquared(v) > 1e-4) out.push(v.clone());
  };
  const straight = (a: THREE.Vector3, b: THREE.Vector3) => {
    const segs = Math.max(1, Math.round(a.distanceTo(b) / 1.5));
    for (let s = 1; s <= segs; s++) push(a.clone().lerp(b, s / segs));
  };

  push(P[0]);
  if (P.length === 2) {
    straight(P[0], P[1]);
  } else {
    const info: Array<{ p: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3 }> = [];
    for (let i = 1; i < P.length - 1; i++) {
      const p = P[i];
      const prev = P[i - 1];
      const next = P[i + 1];
      const d1 = prev.clone().sub(p);
      const l1 = d1.length();
      d1.normalize();
      const d2 = next.clone().sub(p);
      const l2 = d2.length();
      d2.normalize();
      const r = Math.min(radius, l1 * 0.4, l2 * 0.4);
      info.push({ p, a: p.clone().addScaledVector(d1, r), b: p.clone().addScaledVector(d2, r) });
    }
    straight(P[0], info[0].a);
    for (let i = 0; i < info.length; i++) {
      const c = info[i];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const mt = 1 - t;
        push(
          new THREE.Vector3(
            mt * mt * c.a.x + 2 * mt * t * c.p.x + t * t * c.b.x,
            mt * mt * c.a.y + 2 * mt * t * c.p.y + t * t * c.b.y,
            mt * mt * c.a.z + 2 * mt * t * c.p.z + t * t * c.b.z,
          ),
        );
      }
      if (i < info.length - 1) straight(c.b, info[i + 1].a);
    }
    straight(info[info.length - 1].b, P[P.length - 1]);
  }

  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + out[i].distanceTo(out[i - 1]));
  return { pts: out, cum, total: cum[cum.length - 1] };
}

function ribbonGeometry(s: RouteSamples, width: number, lift: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const n = s.pts.length;
  for (let i = 0; i < n; i++) {
    const prev = s.pts[Math.max(0, i - 1)];
    const next = s.pts[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    const rx = -tz;
    const rz = tx;
    const p = s.pts[i];
    const y = p.y + lift;
    positions.push(p.x - rx * (width / 2), y, p.z - rz * (width / 2));
    positions.push(p.x + rx * (width / 2), y, p.z + rz * (width / 2));
    const v = s.cum[i] / 2.4;
    uvs.push(0, v, 1, v);
    if (i < n - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function sampleAt(s: RouteSamples, d: number): THREE.Vector3 {
  const total = s.total;
  const dist = ((d % total) + total) % total;
  let lo = 0;
  let hi = s.cum.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (s.cum[mid] <= dist) lo = mid;
    else hi = mid;
  }
  const a = s.pts[lo];
  const b = s.pts[Math.min(s.pts.length - 1, lo + 1)];
  const seg = Math.max(1e-6, s.cum[lo + 1] - s.cum[lo]);
  return a.clone().lerp(b, (dist - s.cum[lo]) / seg);
}

/** Builds a fresh route for the selected mission; caller disposes the previous one. */
export function createRoute(mission: Mission, accentColor: (hex: string) => THREE.Color = (hex) => new THREE.Color(hex)): RouteSystem {
  const group = new THREE.Group();
  group.name = `city-route-${mission.id}`;
  const accent = accentColor(mission.accent);
  const samples = buildSamples(waypointsFor(mission.id), 3.6);
  const dash = dashTexture();

  const ribbonGeo = ribbonGeometry(samples, 1.35, 0.06);
  const glowGeo = ribbonGeometry(samples, 3.2, 0.03);
  const mainMat = new THREE.MeshBasicMaterial({
    map: dash,
    color: accent,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.renderOrder = 3;
  const ribbon = new THREE.Mesh(ribbonGeo, mainMat);
  ribbon.renderOrder = 4;
  group.add(glowMesh, ribbon);

  // travelling pulse
  const pulseGeo = new THREE.SphereGeometry(0.62, 8, 6);
  const pulseMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.95, toneMapped: false });
  const pulse = new THREE.Mesh(pulseGeo, pulseMat);
  pulse.renderOrder = 5;
  group.add(pulse);

  // arrival point ring
  const R = LEVELS.road + 0.16;
  const ringGeo = new THREE.RingGeometry(1.45, 1.8, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const dotGeo = new THREE.CircleGeometry(0.5, 20);
  dotGeo.rotateX(-Math.PI / 2);
  const originMat = new THREE.MeshBasicMaterial({
    color: 0xf6ecdc,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const originDotMat = new THREE.MeshBasicMaterial({
    color: 0xf6ecdc,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const originRing = new THREE.Mesh(ringGeo, originMat);
  originRing.position.set(ARRIVAL.x, R + 0.04, ARRIVAL.z);
  originRing.renderOrder = 4;
  const originDot = new THREE.Mesh(dotGeo, originDotMat);
  originDot.position.set(ARRIVAL.x, R + 0.05, ARRIVAL.z);
  originDot.renderOrder = 4;
  group.add(originRing, originDot);

  let travelled = 0;

  return {
    group,
    update(dt, motion) {
      if (!motion) {
        pulse.visible = false;
        return;
      }
      pulse.visible = true;
      travelled += dt * 24;
      const p = sampleAt(samples, travelled);
      pulse.position.set(p.x, p.y + 0.35, p.z);
      dash.offset.y -= dt * 1.15;
      const s = 1 + Math.sin(travelled * 0.7) * 0.12;
      pulse.scale.setScalar(s);
    },
    dispose() {
      ribbonGeo.dispose();
      glowGeo.dispose();
      mainMat.dispose();
      glowMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      ringGeo.dispose();
      dotGeo.dispose();
      originMat.dispose();
      originDotMat.dispose();
      dash.dispose();
    },
  };
}
