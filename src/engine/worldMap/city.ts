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
import { districtLabelTexture } from './textures';

export interface CityRuntime {
  update: (dt: number, motion: boolean) => void;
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
  finalizeFoliageAndLamps(kit);
  const updateTraffic = buildTraffic(kit);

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

  let elapsed = 0;
  const update = (dt: number, motion: boolean) => {
    const step = motion ? Math.min(Math.max(dt, 0), 0.05) : 0;
    elapsed += step;
    atmosphere.update(elapsed);
    updateTraffic(step, motion);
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
