import * as THREE from 'three';
import { type QualityConfig } from './layout';
import { createKit } from './kit';
import { createAtmosphere } from './atmosphere';
import { buildTerrain } from './terrain';
import { addAmphitheatre, addCoralIsle, addMarinaGarage, addPalmTerrace } from './landmarks';
import { addPark, fillBlocks } from './buildings';
import { addStreetLamps, buildBeachProps, buildBridge, buildHighway, buildMarina } from './infra';
import { finalizeFoliageAndLamps } from './finalize';
import { buildTraffic } from './traffic';
import { buildBoats } from './boats';
import { districtLabelTexture } from './textures';
import type { EnvironmentState } from './environment';

export interface CityRuntime {
  update: (dt: number, motion: boolean, env: EnvironmentState) => void;
  setDistrictLabelsVisible: (visible: boolean) => void;
  dispose: () => void;
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const anyObj = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    anyObj.geometry?.dispose();
    const list = Array.isArray(anyObj.material) ? anyObj.material : anyObj.material ? [anyObj.material] : [];
    for (const m of list) {
      const maps = m as THREE.Material & {
        map?: THREE.Texture | null;
        emissiveMap?: THREE.Texture | null;
        alphaMap?: THREE.Texture | null;
      };
      maps.map?.dispose();
      maps.emissiveMap?.dispose();
      maps.alphaMap?.dispose();
      m.dispose();
    }
  });
}

/** Builds the full 3D map city: atmosphere, terrain, buildings, landmarks, planting and traffic. */
export function buildCity(renderer: THREE.WebGLRenderer, scene: THREE.Scene, quality: QualityConfig): CityRuntime {
  const atmosphere = createAtmosphere(renderer, scene, quality);
  const kit = createKit(quality);
  scene.add(kit.root);

  buildTerrain(kit);

  fillBlocks(kit, (c, r, ix0, ix1, iz0, iz1) => {
    if (c === 0 && r === 3) {
      addMarinaGarage(kit);
      return true;
    }
    if (c === 3 && r === 1) {
      addAmphitheatre(kit);
      return true;
    }
    if (c === 2 && r === 2) {
      addPark(kit, ix0, ix1, iz0, iz1);
      return true;
    }
    if (c === 2 && r === 4) {
      addPalmTerrace(kit);
      return true;
    }
    return false;
  });

  addCoralIsle(kit);
  buildHighway(kit);
  buildBridge(kit);
  buildBeachProps(kit);
  buildMarina(kit);
  addStreetLamps(kit);

  kit.buildStaticMeshes();
  const foliage = finalizeFoliageAndLamps(kit);
  const updateTraffic = buildTraffic(kit);
  const updateBoats = buildBoats(kit);

  /* ---------------- district name labels ---------------- */
  const labels: THREE.Sprite[] = [];
  const labelDefs: Array<{ text: string; x: number; y: number; z: number; w: number; o: number }> = [
    { text: 'DOWNTOWN', x: 24, y: 82, z: -66, w: 21, o: 0.66 },
    { text: 'MARINA DISTRICT', x: -74, y: 30, z: 30, w: 24, o: 0.66 },
    { text: 'PALM HEIGHTS', x: 46, y: 24, z: 56, w: 22, o: 0.64 },
    { text: 'CORAL ISLE', x: 108, y: 30, z: -6, w: 20, o: 0.64 },
    { text: 'BLUEWATER BAY', x: -126, y: 12, z: -46, w: 27, o: 0.42 },
  ];
  for (const l of labelDefs) {
    const { texture, aspect } = districtLabelTexture(l.text);
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: l.o,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.name = 'district-label';
    sprite.position.set(l.x, l.y, l.z);
    sprite.scale.set(l.w, l.w / aspect, 1);
    sprite.renderOrder = 8;
    labels.push(sprite);
    kit.root.add(sprite);
  }

  /* ---------------- buildings: deterministic window + accent lighting ---------------- */
  const windowMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
  for (const name of ['glass0', 'glass1', 'glass2', 'glass3', 'stucco0', 'stucco1', 'stucco2', 'stucco3', 'brick', 'warehouse']) {
    const mat = kit.materials[name] as THREE.MeshStandardMaterial | undefined;
    if (mat) windowMats.push({ mat, base: mat.emissiveIntensity });
  }
  const accentMat = kit.materials.emissive as THREE.MeshStandardMaterial | undefined;
  const accentBase = accentMat ? accentMat.emissiveIntensity : 0;

  let elapsed = 0;
  let cloudDrift = 0;
  let lastNight = -1;

  const update = (dt: number, motion: boolean, env: EnvironmentState) => {
    const step = motion ? Math.min(Math.max(dt, 0), 0.05) : 0;
    elapsed += step;
    cloudDrift += step * env.wind;

    // Lighting, sky, water, fog and exposure all read from the single shared state.
    atmosphere.applyEnvironment(env);
    atmosphere.update(elapsed, cloudDrift);
    foliage.updateWind(elapsed, env.wind);
    updateTraffic(step, motion, env);
    updateBoats(step, motion);

    if (Math.abs(env.night - lastNight) > 0.004) {
      lastNight = env.night;
      foliage.applyEnvironment(env);
      const scale = 0.05 + 1.35 * env.night;
      for (const w of windowMats) w.mat.emissiveIntensity = w.base * scale;
      if (accentMat) accentMat.emissiveIntensity = accentBase * (0.3 + 0.7 * env.night);
    }
  };

  return {
    update,
    setDistrictLabelsVisible(visible: boolean) {
      for (const l of labels) l.visible = visible;
    },
    dispose() {
      scene.remove(kit.root);
      disposeTree(kit.root);
      scene.environment = null;
      atmosphere.dispose();
    },
  };
}
