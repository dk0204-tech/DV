import * as THREE from 'three';
import { Bucket, matrixAt, type CityKit } from './kit';
import { glowTexture } from './textures';
import type { EnvironmentState } from './environment';

export interface FoliageRuntime {
  /** Drives emissive lamp heads and additive lamp glow from the shared environment. */
  applyEnvironment: (env: EnvironmentState) => void;
  /** Advances wind sway and scales it with the current weather wind. */
  updateWind: (time: number, wind: number) => void;
}

const LAMP_DIMS: Record<'street' | 'highway', { height: number; arm: number }> = {
  street: { height: 4.5, arm: 1.0 },
  highway: { height: 7.6, arm: 1.9 },
};

function keep(i: number, ratio: number): boolean {
  if (ratio >= 0.999) return true;
  return ((i * 47 + 13) % 100) / 100 < ratio;
}

function palmGeometries(): { trunkGeo: THREE.BufferGeometry; crownGeo: THREE.BufferGeometry } {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 6.2, 6, 1);
  trunkGeo.translate(0, 3.1, 0);

  const crown = new Bucket();
  const fronds = 9;
  for (let k = 0; k < fronds; k++) {
    const g = new THREE.PlaneGeometry(0.72, 3.3, 1, 4);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i) + 1.65;
      const t = py / 3.3;
      pos.setXYZ(i, px * (1.05 - 0.78 * t), -0.25 * t - 1.15 * t * t, py);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    crown.addRaw(g, matrixAt(0, 0.22, 0, 0, (k / fronds) * Math.PI * 2, 0));
  }
  const knob = new THREE.SphereGeometry(0.3, 6, 5);
  crown.addRaw(knob, matrixAt(0, 0.08, 0));
  return { trunkGeo, crownGeo: crown.build()! };
}

function lampGeometry(kind: 'street' | 'highway'): THREE.BufferGeometry {
  const { height, arm } = LAMP_DIMS[kind];
  const b = new Bucket();
  b.add(new THREE.BoxGeometry(0.16, height, 0.16), matrixAt(0, height / 2, 0), 2, 2);
  b.add(new THREE.BoxGeometry(arm, 0.12, 0.14), matrixAt(arm / 2, height - 0.15, 0), 2, 2);
  b.add(new THREE.BoxGeometry(0.52, 0.16, 0.32), matrixAt(arm, height - 0.34, 0), 2, 2);
  b.add(new THREE.BoxGeometry(0.36, 0.3, 0.36), matrixAt(0, 0.15, 0), 2, 2);
  return b.build()!;
}

/** Adds instanced palms, trees, street lamps and lamp glow to the kit root. */
export function finalizeFoliageAndLamps(kit: CityKit): FoliageRuntime {
  const q = kit.quality;
  const e = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  /* ---------------- wind sway uniforms shared by foliage materials ---------------- */
  const windUniforms = { uWindTime: { value: 0 }, uWindStrength: { value: 1 } };
  const addWindSway = (mat: THREE.MeshStandardMaterial, heightScale: number, amplitude = 1) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniforms.uWindTime;
      shader.uniforms.uWindStrength = windUniforms.uWindStrength;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  float windPhase = dot(instanceMatrix[3].xz, vec2(0.13, 0.17));
  float windH = clamp(transformed.y / ${heightScale.toFixed(2)}, 0.0, 1.4);
  float windAmt = windH * windH * uWindStrength * ${amplitude.toFixed(2)};
  transformed.x += (sin(uWindTime * 1.15 + windPhase) * 0.16 + sin(uWindTime * 2.3 + windPhase * 1.7) * 0.05) * windAmt;
  transformed.z += cos(uWindTime * 0.95 + windPhase * 1.3) * 0.11 * windAmt;
#endif`,
        );
    };
    mat.customProgramCacheKey = () => `dv-wind-sway-${heightScale}-${amplitude}`;
  };
  const lampGlowMats: THREE.PointsMaterial[] = [];
  const lampHeadMats: THREE.MeshBasicMaterial[] = [];

  /* ---------------- palms ---------------- */
  const palms = kit.palms.filter((_, i) => keep(i, q.palms));
  if (palms.length > 0) {
    const { trunkGeo, crownGeo } = palmGeometries();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6c50, roughness: 0.92 });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.2,
    });
    addWindSway(crownMat, 3.1, 1.0);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, palms.length);
    trunks.name = 'palms-trunks';
    crowns.name = 'palms-crowns';
    trunks.castShadow = q.shadows;
    crowns.castShadow = q.shadows;
    trunks.frustumCulled = false;
    crowns.frustumCulled = false;
    const greens = [0x4d7a44, 0x3f6b3c, 0x5b8349, 0x466f3f].map((c) => new THREE.Color(c));
    palms.forEach((p, i) => {
      e.set(0, p.rot, 0);
      quat.setFromEuler(e);
      matrix.compose(pos.set(p.x, p.y, p.z), quat, scl.set(p.s, p.s, p.s));
      trunks.setMatrixAt(i, matrix);
      matrix.compose(pos.set(p.x, p.y + 6.2 * p.s, p.z), quat, scl.set(p.s, p.s, p.s));
      crowns.setMatrixAt(i, matrix);
      crowns.setColorAt(i, greens[i % greens.length]);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    kit.root.add(trunks, crowns);
  }

  /* ---------------- round + flowering trees ---------------- */
  const trees = kit.trees.filter((_, i) => keep(i, q.trees));
  if (trees.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.17, 0.3, 3.0, 6);
    trunkGeo.translate(0, 1.5, 0);
    const canopyGeo = new THREE.IcosahedronGeometry(1.75, 1);
    canopyGeo.scale(1, 0.85, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7d634b, roughness: 0.92 });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0,
      flatShading: true,
      envMapIntensity: 0.2,
    });
    addWindSway(canopyMat, 3.0, 0.55);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, trees.length);
    trunks.name = 'trees-trunks';
    canopies.name = 'trees-canopies';
    trunks.castShadow = q.shadows;
    canopies.castShadow = q.shadows;
    trunks.frustumCulled = false;
    canopies.frustumCulled = false;
    const greens = [0x557a45, 0x4a6e3e, 0x628449, 0x3f6339].map((c) => new THREE.Color(c));
    const pinks = [0xe893a4, 0xdb7f93, 0xf0a6b1].map((c) => new THREE.Color(c));
    trees.forEach((t, i) => {
      e.set(0, t.rot, 0);
      quat.setFromEuler(e);
      matrix.compose(pos.set(t.x, t.y, t.z), quat, scl.set(t.s, t.s, t.s));
      trunks.setMatrixAt(i, matrix);
      matrix.compose(pos.set(t.x, t.y + 3.0 * t.s, t.z), quat, scl.set(t.s, t.s, t.s));
      canopies.setMatrixAt(i, matrix);
      canopies.setColorAt(i, t.pink ? pinks[i % pinks.length] : greens[i % greens.length]);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    kit.root.add(trunks, canopies);
  }

  /* ---------------- lamps ---------------- */
  for (const kind of ['street', 'highway'] as const) {
    const spots = kit.lamps.filter((l) => l.kind === kind);
    if (spots.length === 0) continue;
    const geo = lampGeometry(kind);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2e323c, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.6 });
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    mesh.name = `lamps-${kind}`;
    mesh.castShadow = q.shadows;
    mesh.frustumCulled = false;
    spots.forEach((l, i) => {
      e.set(0, l.yaw, 0);
      quat.setFromEuler(e);
      matrix.compose(pos.set(l.x, l.y, l.z), quat, scl.set(l.scale, l.scale, l.scale));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    kit.root.add(mesh);

    // Emissive lamp heads that brighten with dusk and night.
    const headGeo = new THREE.BoxGeometry(0.42, 0.07, 0.26);
    const headMat = new THREE.MeshBasicMaterial({ color: 0x4a4338, toneMapped: false });
    const headMesh = new THREE.InstancedMesh(headGeo, headMat, spots.length);
    headMesh.name = `lamp-heads-${kind}`;
    headMesh.frustumCulled = false;
    const dims = LAMP_DIMS[kind];
    spots.forEach((l, i) => {
      const lx = dims.arm * l.scale;
      const ly = (dims.height - 0.43) * l.scale;
      e.set(0, l.yaw, 0);
      quat.setFromEuler(e);
      matrix.compose(
        pos.set(l.x + Math.cos(l.yaw) * lx, l.y + ly, l.z - Math.sin(l.yaw) * lx),
        quat,
        scl.set(l.scale, l.scale, l.scale),
      );
      headMesh.setMatrixAt(i, matrix);
    });
    headMesh.instanceMatrix.needsUpdate = true;
    kit.root.add(headMesh);
    lampHeadMats.push(headMat);
  }

  /* ---------------- warm lamp glow points ---------------- */
  if (q.glow) {
    const positions: number[] = [];
    for (const l of kit.lamps) {
      const dims = LAMP_DIMS[l.kind];
      const lx = dims.arm * l.scale;
      const ly = (dims.height - 0.42) * l.scale;
      positions.push(l.x + Math.cos(l.yaw) * lx, l.y + ly, l.z - Math.sin(l.yaw) * lx);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: glowTexture(),
      color: 0xffcf96,
      size: q.waterDetail >= 2 ? 7.5 : 6.0,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.name = 'lamp-glow';
    points.frustumCulled = false;
    kit.root.add(points);
    lampGlowMats.push(mat);
  }

  const headDay = new THREE.Color(0x4a4338);
  const headNight = new THREE.Color(0xffd9a2);
  return {
    applyEnvironment(env: EnvironmentState) {
      for (const mat of lampGlowMats) {
        mat.opacity = THREE.MathUtils.clamp(0.04 + env.night * 1.2, 0, 1);
        mat.visible = mat.opacity > 0.03;
      }
      const lit = THREE.MathUtils.clamp((env.night - 0.15) / 0.65, 0, 1);
      for (const mat of lampHeadMats) mat.color.copy(headDay).lerp(headNight, lit);
    },
    updateWind(time: number, wind: number) {
      windUniforms.uWindTime.value = time;
      windUniforms.uWindStrength.value = wind;
    },
  };
}
