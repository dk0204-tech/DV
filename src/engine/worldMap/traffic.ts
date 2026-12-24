import * as THREE from 'three';
import { AVENUES_Z, HIGHWAY, LEVELS, STREETS_X } from './layout';
import { Bucket, matrixAt, type CityKit } from './kit';
import type { EnvironmentState } from './environment';

type Sampler = (s: number) => { x: number; z: number; tx: number; tz: number };
type Axis = 'ns' | 'ew';
type SignalAllow = Axis | 'none';
type CarKind = 'sedan' | 'suv' | 'sports' | 'taxi' | 'van' | 'bus';
type RouteKind = 'local' | 'highway';

interface CarState {
  route: number;
  idx: number;
  s: number;
  speed: number;
  cruise: number;
  y: number;
  scale: number;
  lx: number;
  ly: number;
  lz: number;
  halfLen: number;
  color: THREE.Color;
  tailColor: THREE.Color;
  braking: boolean;
  spin: number;
}

interface Route {
  sample: Sampler;
  total: number;
  kind: RouteKind;
  order: number[];
}

interface SignalHead {
  sx: number;
  az: number;
  key: string;
  lamps: number;
}

/* -------------------------------------------------------------------------- */
/*  Signal timing (deterministic, shared with the signal lamp meshes)         */
/* -------------------------------------------------------------------------- */

const SIGNAL_PERIOD = 22;

function signalAt(sx: number, az: number, clock: number): { allow: SignalAllow; yellow: boolean } {
  const offset = (((sx * 7 + az * 13) % SIGNAL_PERIOD) + SIGNAL_PERIOD) % SIGNAL_PERIOD;
  const t = (((clock + offset) % SIGNAL_PERIOD) + SIGNAL_PERIOD) % SIGNAL_PERIOD;
  if (t < 8.5) return { allow: 'ns', yellow: false };
  if (t < 10) return { allow: 'ns', yellow: true };
  if (t < 11) return { allow: 'none', yellow: false };
  if (t < 19.5) return { allow: 'ew', yellow: false };
  if (t < 21) return { allow: 'ew', yellow: true };
  return { allow: 'none', yellow: false };
}

function nearest(values: readonly number[], v: number): number {
  let best = values[0];
  let bestD = Infinity;
  for (let i = 0; i < values.length; i++) {
    const d = Math.abs(values[i] - v);
    if (d < bestD) {
      bestD = d;
      best = values[i];
    }
  }
  return best;
}

/* -------------------------------------------------------------------------- */
/*  Lane geometry                                                             */
/* -------------------------------------------------------------------------- */

/** Rounded rectangular loop, offset to the right-hand lane, sampled by distance. */
function makeLoop(corners: Array<[number, number]>, radius: number, laneOffset: number): { sample: Sampler; total: number } {
  const n = corners.length;
  const info = corners.map((p1, i) => {
    const p0 = corners[(i - 1 + n) % n];
    const p2 = corners[(i + 1) % n];
    const v0x = p0[0] - p1[0];
    const v0z = p0[1] - p1[1];
    const v2x = p2[0] - p1[0];
    const v2z = p2[1] - p1[1];
    const l0 = Math.hypot(v0x, v0z);
    const l2 = Math.hypot(v2x, v2z);
    const r = Math.min(radius, l0 * 0.34, l2 * 0.34);
    return {
      p1,
      ax: p1[0] + (v0x / l0) * r,
      az: p1[1] + (v0z / l0) * r,
      bx: p1[0] + (v2x / l2) * r,
      bz: p1[1] + (v2z / l2) * r,
    };
  });

  const pts: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < n; i++) {
    const cur = info[i];
    const prev = info[(i - 1 + n) % n];
    const dx = cur.ax - prev.bx;
    const dz = cur.az - prev.bz;
    const len = Math.hypot(dx, dz);
    if (len > 0.3) {
      const segs = Math.max(1, Math.round(len / 1.6));
      for (let s = 0; s < segs; s++) {
        pts.push({ x: prev.bx + (dx * s) / segs, z: prev.bz + (dz * s) / segs });
      }
    }
    for (let s = 0; s <= 9; s++) {
      const t = s / 9;
      const mt = 1 - t;
      pts.push({
        x: mt * mt * cur.ax + 2 * mt * t * cur.p1[0] + t * t * cur.bx,
        z: mt * mt * cur.az + 2 * mt * t * cur.p1[1] + t * t * cur.bz,
      });
    }
  }

  // Offset every point to the right side of the travel direction (right-hand traffic).
  const count = pts.length;
  const lane: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < count; i++) {
    const prev = pts[(i - 1 + count) % count];
    const next = pts[(i + 1) % count];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    lane.push({ x: pts[i].x - tz * laneOffset, z: pts[i].z + tx * laneOffset });
  }

  const cum: number[] = [0];
  for (let i = 0; i < count; i++) {
    const a = lane[i];
    const b = lane[(i + 1) % count];
    cum.push(cum[i] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const total = cum[count];

  const sample: Sampler = (s) => {
    const d = ((s % total) + total) % total;
    let lo = 0;
    let hi = count;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const a = lane[lo];
    const b = lane[(lo + 1) % count];
    const seg = Math.max(1e-6, cum[lo + 1] - cum[lo]);
    const t = (d - cum[lo]) / seg;
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: tx / l, tz: tz / l };
  };
  return { sample, total };
}

/* -------------------------------------------------------------------------- */
/*  Vehicle definitions                                                       */
/* -------------------------------------------------------------------------- */

interface KindSpec {
  lx: number;
  ly: number;
  lz: number;
  speed: number;
  colors: number[];
}

const KINDS: Record<CarKind, KindSpec> = {
  sedan: { lx: 1, ly: 1, lz: 1, speed: 1, colors: [0xf2ede2, 0xd9d6cf, 0x2f3640, 0x3d5a80, 0x8c2f2f, 0x6f7d86, 0xc9c2b6] },
  suv: { lx: 1.02, ly: 1.16, lz: 1.05, speed: 0.94, colors: [0x23272e, 0xf0eee9, 0x4c5b4a, 0x7a5a44, 0x9aa0a6] },
  sports: { lx: 1.08, ly: 0.82, lz: 1.02, speed: 1.14, colors: [0xb3262e, 0x1e5fa8, 0xf2c14e, 0x222831, 0xf0f0f0] },
  taxi: { lx: 1, ly: 1.02, lz: 1, speed: 1.03, colors: [0xf0b429] },
  van: { lx: 1.15, ly: 1.28, lz: 1.06, speed: 0.88, colors: [0xf3f1ea, 0xdcdcdc, 0x51606b] },
  bus: { lx: 1.7, ly: 1.55, lz: 1.12, speed: 0.76, colors: [0xe8e4da, 0x2f6f7e] },
};

const KIND_ORDER: Array<{ kind: CarKind; weight: number }> = [
  { kind: 'sedan', weight: 0.33 },
  { kind: 'suv', weight: 0.24 },
  { kind: 'sports', weight: 0.14 },
  { kind: 'taxi', weight: 0.12 },
  { kind: 'van', weight: 0.13 },
  { kind: 'bus', weight: 0.04 },
];

function pickKind(r: number): CarKind {
  let acc = 0;
  for (const k of KIND_ORDER) {
    acc += k.weight;
    if (r < acc) return k.kind;
  }
  return 'sedan';
}

/**
 * Instanced, signal-aware traffic: lane-following vehicles with spacing, gradual
 * acceleration, intersection stop lines, traffic signals, highway lanes, and
 * head / brake lights that respond to the shared environment state.
 */
export function buildTraffic(kit: CityKit): (dt: number, motion: boolean, env?: EnvironmentState) => void {
  const q = kit.quality;
  const routes: Route[] = [];
  const cars: CarState[] = [];

  const loops: Array<{ corners: Array<[number, number]>; cars: number; speed: number }> = [
    { corners: [[-74, -66], [38, -66], [38, -38], [-74, -38]], cars: 6, speed: 9.0 },
    { corners: [[-74, -12], [64, -12], [64, 16], [-74, 16]], cars: 7, speed: 8.5 },
    { corners: [[-46, 46], [38, 46], [38, 72], [-46, 72]], cars: 6, speed: 7.9 },
    { corners: [[-74, 16], [-46, 16], [-46, 46], [-74, 46]], cars: 4, speed: 7.2 },
    { corners: [[-18, -94], [64, -94], [64, -66], [-18, -66]], cars: 5, speed: 8.4 },
  ];

  const addRoute = (route: Route) => {
    routes.push(route);
  };

  loops.forEach((loop, li) => {
    const { sample, total } = makeLoop(loop.corners, 4.2, 1.35);
    addRoute({ sample, total, kind: 'local', order: [] });
    const routeIndex = routes.length - 1;
    const count = Math.max(1, Math.round(loop.cars * q.traffic));
    for (let i = 0; i < count; i++) {
      const kind = pickKind(kit.rng());
      const spec = KINDS[kind];
      const scale = 0.94 + kit.rng() * 0.1;
      cars.push({
        route: routeIndex,
        idx: cars.length,
        s: (total * (i + 0.35)) / count + li * 7,
        speed: loop.speed * spec.speed * 0.55,
        cruise: loop.speed * spec.speed * (0.9 + kit.rng() * 0.2),
        y: LEVELS.road + 0.02,
        scale,
        lx: spec.lx,
        ly: spec.ly,
        lz: spec.lz,
        halfLen: 1.25 * spec.lx * scale,
        color: new THREE.Color(spec.colors[Math.floor(kit.rng() * spec.colors.length) % spec.colors.length]),
        tailColor: new THREE.Color(),
        braking: false,
        spin: kit.rng() * Math.PI * 2,
      });
    }
  });

  // Highway lanes: same direction, higher speeds, longer safe gaps.
  const hwCount = Math.max(2, Math.round(5 * q.traffic));
  for (const dir of [1, -1] as const) {
    const z = HIGHWAY.z + dir * 2.45;
    const xStart = dir > 0 ? HIGHWAY.x0 : HIGHWAY.x1;
    const xEnd = dir > 0 ? HIGHWAY.x1 : HIGHWAY.x0;
    const total = Math.abs(xEnd - xStart);
    const sample: Sampler = (s) => {
      const d = ((s % total) + total) % total;
      return { x: xStart + dir * d, z, tx: dir, tz: 0 };
    };
    addRoute({ sample, total, kind: 'highway', order: [] });
    const routeIndex = routes.length - 1;
    for (let i = 0; i < hwCount; i++) {
      const kind = pickKind(kit.rng() * 0.8);
      const spec = KINDS[kind];
      const scale = 0.96 + kit.rng() * 0.12;
      cars.push({
        route: routeIndex,
        idx: cars.length,
        s: (total * (i + 0.5)) / hwCount + (dir > 0 ? 0 : total * 0.25),
        speed: 13 + kit.rng() * 4,
        cruise: (16.5 + kit.rng() * 4.5) * spec.speed,
        y: HIGHWAY.top + 0.02,
        scale,
        lx: spec.lx,
        ly: spec.ly,
        lz: spec.lz,
        halfLen: 1.25 * spec.lx * scale,
        color: new THREE.Color(spec.colors[Math.floor(kit.rng() * spec.colors.length) % spec.colors.length]),
        tailColor: new THREE.Color(),
        braking: false,
        spin: kit.rng() * Math.PI * 2,
      });
    }
  }

  routes.forEach((r) => {
    for (let i = 0; i < cars.length; i++) if (cars[i].route === routes.indexOf(r)) r.order.push(i);
  });

  const count = cars.length;

  /* ---------------- vehicle geometry (shared, instanced) ---------------- */
  const bodyBucket = new Bucket();
  bodyBucket.add(new THREE.BoxGeometry(2.5, 0.46, 1.16), matrixAt(0, 0.56, 0), 1, 1);
  bodyBucket.add(new THREE.BoxGeometry(0.66, 0.16, 1.04), matrixAt(0.94, 0.83, 0), 1, 1);
  bodyBucket.add(new THREE.BoxGeometry(0.5, 0.14, 1.04), matrixAt(-0.98, 0.82, 0), 1, 1);
  const bodyGeo = bodyBucket.build()!;
  const cabinBucket = new Bucket();
  cabinBucket.add(new THREE.BoxGeometry(1.38, 0.42, 1.0), matrixAt(-0.08, 1.0, 0), 1, 1);
  const cabinGeo = cabinBucket.build()!;
  const wheelGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.2, 10);
  wheelGeo.rotateX(Math.PI / 2);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.35, envMapIntensity: 1.0 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x172430, roughness: 0.15, metalness: 0.5, envMapIntensity: 1.2 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14151b, roughness: 0.85 });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
  const cabins = new THREE.InstancedMesh(cabinGeo, cabinMat, count);
  const wheels = new THREE.InstancedMesh(wheelGeo, wheelMat, count * 4);
  for (const m of [bodies, cabins, wheels]) {
    m.castShadow = q.shadows;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  bodies.name = 'traffic-bodies';
  cabins.name = 'traffic-cabins';
  wheels.name = 'traffic-wheels';
  cars.forEach((c, i) => bodies.setColorAt(i, c.color));
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;

  /* ---------------- head + tail lights (2 instances per car) ---------------- */
  const lampGeo = new THREE.BoxGeometry(0.07, 0.14, 0.24);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0cf, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false });
  const heads = new THREE.InstancedMesh(lampGeo, headMat, count * 2);
  const tails = new THREE.InstancedMesh(lampGeo, tailMat, count * 2);
  for (const m of [heads, tails]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.renderOrder = 2;
  }
  heads.name = 'traffic-headlights';
  tails.name = 'traffic-taillights';
  const tailBase = new THREE.Color();
  cars.forEach((_, i) => {
    tails.setColorAt(i * 2, tailBase.setRGB(0.42, 0.06, 0.05));
    tails.setColorAt(i * 2 + 1, tailBase.setRGB(0.42, 0.06, 0.05));
  });
  if (tails.instanceColor) tails.instanceColor.needsUpdate = true;

  kit.root.add(bodies, cabins, wheels, heads, tails);

  /* ---------------- visible traffic signals at grid intersections ---------------- */
  const intersections: Array<{ sx: number; az: number; sxIndex: number; azIndex: number }> = [];
  STREETS_X.forEach((sx, si) => AVENUES_Z.forEach((az, ai) => intersections.push({ sx, az, sxIndex: si, azIndex: ai })));
  const signalCount = intersections.length;
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.075, 3.0, 5);
  const housingGeo = new THREE.BoxGeometry(0.26, 0.72, 0.2);
  const signalLampGeo = new THREE.BoxGeometry(0.16, 0.16, 0.22);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.5, metalness: 0.55 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.65, metalness: 0.3 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, signalCount * 2);
  const housings = new THREE.InstancedMesh(housingGeo, housingMat, signalCount * 2);
  const lamps = new THREE.InstancedMesh(signalLampGeo, lampMat, signalCount * 6);
  poles.name = 'signal-poles';
  housings.name = 'signal-housings';
  lamps.name = 'signal-lamps';
  for (const m of [poles, housings, lamps]) {
    m.castShadow = false;
    m.frustumCulled = false;
  }
  const signalHeads: SignalHead[] = [];
  const yBase = LEVELS.block + 0.02;
  const sM = new THREE.Matrix4();
  const sPos = new THREE.Vector3();
  const sQuat = new THREE.Quaternion();
  const sScale = new THREE.Vector3(1, 1, 1);
  const sEuler = new THREE.Euler();
  intersections.forEach((it, i) => {
    const yaw = (it.sxIndex + it.azIndex) % 2 === 0 ? 0 : Math.PI / 2;
    for (let h = 0; h < 2; h++) {
      const sign = h === 0 ? -1 : 1;
      const px = it.sx + sign * 3.4;
      const pz = it.az + sign * 3.9;
      const idx = i * 2 + h;
      sQuat.identity();
      sPos.set(px, yBase + 1.5, pz);
      sM.compose(sPos, sQuat, sScale);
      poles.setMatrixAt(idx, sM);
      sEuler.set(0, yaw, 0);
      sQuat.setFromEuler(sEuler);
      sPos.set(px, yBase + 3.05, pz);
      sM.compose(sPos, sQuat, sScale);
      housings.setMatrixAt(idx, sM);
      for (let l = 0; l < 3; l++) {
        sPos.set(px, yBase + 3.29 - l * 0.24, pz);
        sM.compose(sPos, sQuat, sScale);
        lamps.setMatrixAt(i * 6 + h * 3 + l, sM);
        lamps.setColorAt(i * 6 + h * 3 + l, tailBase.setRGB(0.06, 0.07, 0.09));
      }
    }
    signalHeads.push({ sx: it.sx, az: it.az, key: '', lamps: i });
  });
  poles.instanceMatrix.needsUpdate = true;
  housings.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
  if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  kit.root.add(poles, housings, lamps);

  const SIG_RED = [new THREE.Color(0xff3d30), new THREE.Color(0xffc233), new THREE.Color(0x33de7c)];
  const SIG_OFF = new THREE.Color(0x161a20);

  /* ---------------- per-frame state ---------------- */
  const carM = new THREE.Matrix4();
  const localM = new THREE.Matrix4();
  const wheelM = new THREE.Matrix4();
  const lightM = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const wheelOffsets: Array<[number, number]> = [
    [0.78, 0.58],
    [0.78, -0.58],
    [-0.78, 0.58],
    [-0.78, -0.58],
  ];
  let clock = 0;
  let lastNight = -1;

  const update = (dt: number, motion: boolean, env?: EnvironmentState) => {
    const step = motion ? Math.min(Math.max(dt, 0), 0.05) : 0;
    if (step > 0) clock += step;
    const night = env ? env.night : 0.72;
    const headFactor = THREE.MathUtils.clamp((night - 0.42) / 0.48, 0, 1);
    const tailOpacity = 0.3 + 0.7 * THREE.MathUtils.clamp((night - 0.2) / 0.6, 0, 1);
    const lightsChanged = Math.abs(night - lastNight) > 0.01;
    if (lightsChanged) {
      headMat.opacity = headFactor;
      tailMat.opacity = tailOpacity;
      heads.visible = headFactor > 0.02;
      lastNight = night;
    }

    // Keep each route ordered by distance for leader / follower gaps.
    for (const r of routes) r.order.sort((a, b) => cars[a].s - cars[b].s);

    let tailsDirty = lightsChanged;

    for (let ri = 0; ri < routes.length; ri++) {
      const r = routes[ri];
      const n = r.order.length;
      for (let k = 0; k < n; k++) {
        const c = cars[r.order[k]];
        const p = r.sample(c.s);
        let desired = c.cruise;

        // Follow the vehicle ahead on the same lane.
        if (n > 1) {
          const leader = cars[r.order[(k + 1) % n]];
          let ds = leader.s - c.s;
          ds = ((ds % r.total) + r.total) % r.total;
          const gap = ds - (c.halfLen + leader.halfLen);
          const followLimit = Math.max(0, (gap - 2.2) * 0.85);
          if (followLimit < desired) desired = followLimit;
        }

        // Traffic signals on the local grid (highway has priority / no signals).
        if (r.kind === 'local') {
          const frontX = p.x + p.tx * 2.0;
          const frontZ = p.z + p.tz * 2.0;
          const ix = nearest(STREETS_X, frontX);
          const iz = nearest(AVENUES_Z, frontZ);
          const dx = ix - p.x;
          const dz = iz - p.z;
          const ahead = dx * p.tx + dz * p.tz;
          const lateral = Math.abs(dx * -p.tz + dz * p.tx);
          if (lateral < 3.8 && ahead > 4.7 && ahead < 18) {
            const axis: Axis = Math.abs(p.tx) >= Math.abs(p.tz) ? 'ew' : 'ns';
            const sig = signalAt(ix, iz, clock);
            const mustStop = sig.allow !== axis || (sig.yellow && ahead > 7.5);
            if (mustStop) {
              const stopSpeed = Math.sqrt(2 * 5.2 * Math.max(0, ahead - 4.8));
              if (stopSpeed < desired) desired = stopSpeed;
            }
          }
        }

        const speedBefore = c.speed;
        const accel = desired > c.speed ? 3.0 : 7.0;
        c.speed += THREE.MathUtils.clamp(desired - c.speed, -accel * step, accel * step);
        if (c.speed < 0.015 && desired < 0.05) c.speed = 0;
        c.speed = Math.max(0, c.speed);
        if (step > 0) {
          c.s += c.speed * step;
          c.spin += (c.speed * step) / (0.27 * c.scale);
        }
        const braking = c.speed < speedBefore - 0.01 || (c.speed < 0.15 && desired < 0.1);
        if (braking !== c.braking) {
          c.braking = braking;
          tails.setColorAt(c.idx * 2, tailBase.setRGB(braking ? 1.0 : 0.42, braking ? 0.16 : 0.06, braking ? 0.1 : 0.05));
          tails.setColorAt(c.idx * 2 + 1, tailBase);
          tailsDirty = true;
        }

        const yaw = Math.atan2(-p.tz, p.tx);
        euler.set(0, yaw, 0);
        quat.setFromEuler(euler);
        carM.compose(pos.set(p.x, c.y, p.z), quat, scl.set(c.scale * c.lx, c.scale * c.ly, c.scale * c.lz));
        bodies.setMatrixAt(c.idx, carM);
        cabins.setMatrixAt(c.idx, carM);
        for (let w = 0; w < 4; w++) {
          const [ox, oz] = wheelOffsets[w];
          euler.set(0, 0, c.spin);
          quat.setFromEuler(euler);
          localM.compose(pos.set(ox, 0.27, oz), quat, scl.set(1, 1, 1));
          wheelM.multiplyMatrices(carM, localM);
          wheels.setMatrixAt(c.idx * 4 + w, wheelM);
        }

        // Head lamps at the front, tail lamps at the rear.
        quat.identity();
        for (let side = 0; side < 2; side++) {
          const sz = side === 0 ? 0.38 : -0.38;
          localM.compose(pos.set(1.27, 0.64, sz), quat, scl.set(1, 1, 1));
          lightM.multiplyMatrices(carM, localM);
          heads.setMatrixAt(c.idx * 2 + side, lightM);
          localM.compose(pos.set(-1.27, 0.67, sz), quat, scl.set(1, 1, 1));
          lightM.multiplyMatrices(carM, localM);
          tails.setMatrixAt(c.idx * 2 + side, lightM);
        }
      }
    }

    bodies.instanceMatrix.needsUpdate = true;
    cabins.instanceMatrix.needsUpdate = true;
    wheels.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
    if (tailsDirty && tails.instanceColor) {
      tails.instanceColor.needsUpdate = true;
      tailsDirty = false;
    }

    // Signal lamp colours change only when the phase for an intersection changes.
    let signalDirty = false;
    for (let i = 0; i < signalHeads.length; i++) {
      const head = signalHeads[i];
      const sig = signalAt(head.sx, head.az, clock);
      const key = sig.allow === 'ns' ? (sig.yellow ? 'nsy' : 'nsg') : sig.allow === 'ew' ? (sig.yellow ? 'ewy' : 'ewg') : 'red';
      if (key === head.key) continue;
      head.key = key;
      // Green phase lights the green lamp (index 2); yellow lights amber (index 1).
      const activeLamp = sig.yellow ? 1 : 2;
      const onColor = sig.yellow ? SIG_RED[1] : SIG_RED[2];
      for (let h = 0; h < 2; h++) {
        for (let l = 0; l < 3; l++) {
          const on = sig.allow !== 'none' && l === activeLamp;
          lamps.setColorAt(head.lamps * 6 + h * 3 + l, tailBase.copy(on ? onColor : SIG_OFF));
        }
      }
      signalDirty = true;
    }
    if (signalDirty && lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };

  update(0, false);
  return update;
}
