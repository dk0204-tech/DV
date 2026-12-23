import * as THREE from 'three';
import { HIGHWAY, LEVELS } from './layout';
import { Bucket, matrixAt, type CityKit } from './kit';

type Sampler = (s: number) => { x: number; z: number; tx: number; tz: number };

interface CarState {
  sample: Sampler;
  total: number;
  s: number;
  speed: number;
  y: number;
  color: THREE.Color;
  scale: number;
}

/** Rounded rectangular loop, offset to the right-hand lane, sampled by distance. */
function makeLoop(
  corners: Array<[number, number]>,
  radius: number,
  laneOffset: number,
): { sample: Sampler; total: number } {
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

  // offset every point to the right side of the travel direction (right-hand traffic)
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
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: tx / l, tz: tz / l };
  };
  return { sample, total };
}

/**
 * Instanced traffic: loop circuits on the city grid and both highway lanes.
 * Returns an update function that advances and writes the instance matrices.
 */
export function buildTraffic(kit: CityKit): (dt: number, motion: boolean) => void {
  const q = kit.quality;
  const palette = [0xf2ede2, 0xe46f5f, 0x58b7b2, 0xf0c069, 0xd9d3c7, 0x3d5a80, 0xb48ead, 0xc94f4f, 0xeeeeea].map(
    (c) => new THREE.Color(c),
  );
  const cars: CarState[] = [];

  const loops: Array<{ corners: Array<[number, number]>; cars: number; speed: number }> = [
    { corners: [[-74, -66], [38, -66], [38, -38], [-74, -38]], cars: 4, speed: 8.8 },
    { corners: [[-74, -12], [64, -12], [64, 16], [-74, 16]], cars: 5, speed: 8.2 },
    { corners: [[-46, 46], [38, 46], [38, 72], [-46, 72]], cars: 4, speed: 7.6 },
    { corners: [[-74, 16], [-46, 16], [-46, 46], [-74, 46]], cars: 3, speed: 7.0 },
  ];
  loops.forEach((loop, li) => {
    const { sample, total } = makeLoop(loop.corners, 4.2, 1.35);
    const count = Math.max(1, Math.round(loop.cars * q.traffic));
    for (let i = 0; i < count; i++) {
      cars.push({
        sample,
        total,
        s: (total * (i + 0.35)) / count + li * 7,
        speed: loop.speed * (0.9 + kit.rng() * 0.2),
        y: LEVELS.road + 0.02,
        color: palette[(li * 3 + i * 2) % palette.length],
        scale: 0.92 + kit.rng() * 0.16,
      });
    }
  });

  const hwCount = Math.max(1, Math.round(4 * q.traffic));
  for (const dir of [1, -1] as const) {
    const z = HIGHWAY.z + dir * 2.45;
    const xStart = dir > 0 ? HIGHWAY.x0 : HIGHWAY.x1;
    const xEnd = dir > 0 ? HIGHWAY.x1 : HIGHWAY.x0;
    const total = Math.abs(xEnd - xStart);
    const sample: Sampler = (s) => {
      const d = ((s % total) + total) % total;
      return { x: xStart + dir * d, z, tx: dir, tz: 0 };
    };
    for (let i = 0; i < hwCount; i++) {
      cars.push({
        sample,
        total,
        s: (total * (i + 0.5)) / hwCount + (dir > 0 ? 0 : total * 0.25),
        speed: 14 + kit.rng() * 5,
        y: HIGHWAY.top + 0.02,
        color: palette[(i * 3 + (dir > 0 ? 1 : 4)) % palette.length],
        scale: 0.96 + kit.rng() * 0.18,
      });
    }
  }

  const count = cars.length;

  /* ---------------- geometry ---------------- */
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

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.35,
    envMapIntensity: 1.0,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x172430,
    roughness: 0.15,
    metalness: 0.5,
    envMapIntensity: 1.2,
  });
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
  kit.root.add(bodies, cabins, wheels);

  /* ---------------- per-frame update ---------------- */
  const carM = new THREE.Matrix4();
  const localM = new THREE.Matrix4();
  const wheelM = new THREE.Matrix4();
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

  const update = (dt: number, motion: boolean) => {
    for (let i = 0; i < count; i++) {
      const c = cars[i];
      if (motion) c.s += c.speed * dt;
      const p = c.sample(c.s);
      const yaw = Math.atan2(-p.tz, p.tx);
      euler.set(0, yaw, 0);
      quat.setFromEuler(euler);
      carM.compose(pos.set(p.x, c.y, p.z), quat, scl.set(c.scale, c.scale, c.scale));
      bodies.setMatrixAt(i, carM);
      cabins.setMatrixAt(i, carM);
      const spin = c.s / 0.27;
      for (let w = 0; w < 4; w++) {
        const [ox, oz] = wheelOffsets[w];
        euler.set(0, 0, spin);
        quat.setFromEuler(euler);
        localM.compose(pos.set(ox, 0.27, oz), quat, scl.set(1, 1, 1));
        wheelM.multiplyMatrices(carM, localM);
        wheels.setMatrixAt(i * 4 + w, wheelM);
      }
    }
    bodies.instanceMatrix.needsUpdate = true;
    cabins.instanceMatrix.needsUpdate = true;
    wheels.instanceMatrix.needsUpdate = true;
  };
  update(0, false);
  return update;
}
