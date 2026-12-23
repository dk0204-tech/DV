import * as THREE from 'three';
import { type QualityConfig } from './layout';
import {
  brickFacade, glassFacade, groundTexture, mulberry32, stuccoFacade, warehouseFacade,
  type GroundKind,
} from './textures';

/** World-units covered by one texture repeat for each material bucket. */
export const UV_UNITS: Record<string, { u: number; v: number }> = {
  glass0: { u: 16, v: 27 },
  glass1: { u: 16, v: 27 },
  glass2: { u: 16, v: 27 },
  glass3: { u: 16, v: 27 },
  stucco0: { u: 15.6, v: 18.6 },
  stucco1: { u: 15.6, v: 18.6 },
  stucco2: { u: 15.6, v: 18.6 },
  stucco3: { u: 15.6, v: 18.6 },
  brick: { u: 15.6, v: 19.8 },
  warehouse: { u: 15, v: 13 },
  trim: { u: 3.2, v: 3.2 },
  roof: { u: 4, v: 4 },
  terracotta: { u: 3, v: 3 },
  darkMetal: { u: 2, v: 2 },
  emissive: { u: 2, v: 2 },
  paving: { u: 3.4, v: 3.4 },
  asphalt: { u: 6, v: 6 },
  grass: { u: 4.4, v: 4.4 },
  wood: { u: 2.4, v: 2.4 },
  marking: { u: 2, v: 2 },
  pond: { u: 2, v: 2 },
  pool: { u: 2, v: 2 },
  coral: { u: 2, v: 2 },
  teal: { u: 2, v: 2 },
  amber: { u: 2, v: 2 },
  boatWhite: { u: 2, v: 2 },
  boatNavy: { u: 2, v: 2 },
  earth: { u: 8, v: 8 },
  sand: { u: 5, v: 5 },
};

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();

export function matrixAt(
  cx: number,
  cy: number,
  cz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Matrix4 {
  _euler.set(rx, ry, rz);
  _quat.setFromEuler(_euler);
  return new THREE.Matrix4().compose(_pos.set(cx, cy, cz), _quat, _scl.set(sx, sy, sz));
}

/** Collects transformed geometry so each material becomes one merged mesh. */
export class Bucket {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];
  private count = 0;

  /** Adds geometry with box-projected world UVs (seamless tiling across boxes). */
  add(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, uUnit: number, vUnit: number): void {
    const pos = geometry.attributes.position;
    const nrm = geometry.attributes.normal;
    if (!pos || !nrm) return;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      n.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(n.x, n.y, n.z);
      const ax = Math.abs(n.x);
      const ay = Math.abs(n.y);
      const az = Math.abs(n.z);
      if (ay > 0.6) this.uvs.push(v.x / uUnit, v.z / uUnit);
      else if (ax > az) this.uvs.push(v.z / uUnit, v.y / vUnit);
      else this.uvs.push(v.x / uUnit, v.y / vUnit);
    }
    this.pushIndex(geometry, pos.count);
    geometry.dispose();
  }

  /** Adds geometry keeping its own UVs (sprites-like custom shapes). */
  addRaw(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): void {
    const pos = geometry.attributes.position;
    const nrm = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    if (!pos || !nrm || !uv) return;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      n.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(n.x, n.y, n.z);
      this.uvs.push(uv.getX(i), uv.getY(i));
    }
    this.pushIndex(geometry, pos.count);
    geometry.dispose();
  }

  private pushIndex(geometry: THREE.BufferGeometry, vertexCount: number): void {
    const index = geometry.index;
    if (index) {
      for (let i = 0; i < index.count; i++) this.indices.push(this.count + index.getX(i));
    } else {
      for (let i = 0; i < vertexCount; i++) this.indices.push(this.count + i);
    }
    this.count += vertexCount;
  }

  build(): THREE.BufferGeometry | null {
    if (this.count === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setIndex(this.indices);
    geo.computeBoundingSphere();
    return geo;
  }
}

export interface PalmSpot {
  x: number;
  z: number;
  y: number;
  s: number;
  rot: number;
}

export interface TreeSpot extends PalmSpot {
  pink: boolean;
}

export interface LampSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kind: 'street' | 'highway';
}

export interface CityKit {
  quality: QualityConfig;
  root: THREE.Group;
  rng: () => number;
  rand: (a: number, b: number) => number;
  materials: Record<string, THREE.Material>;
  textures: THREE.Texture[];
  bucket: (name: string) => Bucket;
  box: (
    name: string,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    rot?: { rx?: number; ry?: number; rz?: number },
  ) => void;
  cyl: (name: string, cx: number, cy: number, cz: number, rTop: number, rBot: number, h: number, radial?: number) => void;
  cone4: (name: string, cx: number, baseY: number, cz: number, w: number, h: number, d: number) => void;
  disc: (name: string, cx: number, topY: number, cz: number, rx: number, rz: number, thickness?: number) => void;
  addGeo: (name: string, geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) => void;
  addPalm: (x: number, z: number, y?: number, s?: number) => void;
  addTree: (x: number, z: number, y?: number, s?: number, pink?: boolean) => void;
  buildStaticMeshes: () => void;
  palms: PalmSpot[];
  trees: TreeSpot[];
  lamps: LampSpot[];
}

function tune(tex: THREE.Texture, anisotropy: number): THREE.Texture {
  tex.anisotropy = anisotropy;
  return tex;
}

export function createKit(quality: QualityConfig): CityKit {
  const root = new THREE.Group();
  root.name = 'vista-bay-city';
  const rng = mulberry32(20261223);
  const rand = (a: number, b: number) => a + rng() * (b - a);
  const materials: Record<string, THREE.Material> = {};
  const textures: THREE.Texture[] = [];
  const buckets = new Map<string, Bucket>();
  const palms: PalmSpot[] = [];
  const trees: TreeSpot[] = [];
  const lamps: LampSpot[] = [];

  const aniso = quality.anisotropy;
  const groundMat = (kind: GroundKind, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
    const map = tune(groundTexture(kind), aniso);
    textures.push(map);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, ...extra });
  };

  // Facades
  for (let i = 0; i < 4; i++) {
    const g = glassFacade(i);
    textures.push(g.map, g.emissive);
    materials[`glass${i}`] = new THREE.MeshStandardMaterial({
      map: g.map,
      emissiveMap: g.emissive,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.05,
      roughness: 0.24,
      metalness: 0.55,
      envMapIntensity: 1.05,
    });
  }
  for (let i = 0; i < 4; i++) {
    const s = stuccoFacade(i);
    textures.push(s.map, s.emissive);
    materials[`stucco${i}`] = new THREE.MeshStandardMaterial({
      map: s.map,
      emissiveMap: s.emissive,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.85,
      roughness: 0.86,
      metalness: 0,
      envMapIntensity: 0.3,
    });
  }
  const brick = brickFacade();
  textures.push(brick.map, brick.emissive);
  materials.brick = new THREE.MeshStandardMaterial({
    map: brick.map,
    emissiveMap: brick.emissive,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.85,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.25,
  });
  const wh = warehouseFacade();
  textures.push(wh.map, wh.emissive);
  materials.warehouse = new THREE.MeshStandardMaterial({
    map: wh.map,
    emissiveMap: wh.emissive,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.95,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.25,
  });

  // Surfaces
  materials.trim = groundMat('concrete', { roughness: 0.82, envMapIntensity: 0.3 });
  materials.paving = groundMat('paving', { roughness: 0.88, envMapIntensity: 0.25 });
  materials.asphalt = groundMat('asphalt', { roughness: 0.9, envMapIntensity: 0.25 });
  materials.grass = groundMat('grass', { roughness: 0.95, envMapIntensity: 0.15 });
  materials.roof = groundMat('roof', { roughness: 0.9, envMapIntensity: 0.2 });
  materials.terracotta = groundMat('terracotta', { roughness: 0.85, envMapIntensity: 0.2 });
  materials.wood = groundMat('wood', { roughness: 0.85, envMapIntensity: 0.2 });
  materials.earth = groundMat('concrete', { color: new THREE.Color(0x6d6257), roughness: 0.95 });
  materials.sand = groundMat('sand', { roughness: 0.96, envMapIntensity: 0.15 });

  materials.darkMetal = new THREE.MeshStandardMaterial({ color: 0x2c3039, roughness: 0.45, metalness: 0.55, envMapIntensity: 0.7 });
  materials.emissive = new THREE.MeshStandardMaterial({
    color: 0x4a3520,
    emissive: new THREE.Color(0xffb45e),
    emissiveIntensity: 1.9,
    roughness: 0.5,
  });
  materials.marking = new THREE.MeshBasicMaterial({ color: 0xf2e5cd, transparent: true, opacity: 0.55, depthWrite: false });
  materials.pond = new THREE.MeshStandardMaterial({
    color: 0x2f7381,
    roughness: 0.12,
    metalness: 0.5,
    envMapIntensity: 1.1,
    emissive: new THREE.Color(0x153f4a),
    emissiveIntensity: 0.3,
  });
  materials.pool = new THREE.MeshStandardMaterial({
    color: 0x49b9cf,
    roughness: 0.12,
    metalness: 0.35,
    envMapIntensity: 0.9,
    emissive: new THREE.Color(0x1b6f86),
    emissiveIntensity: 0.35,
  });
  materials.coral = new THREE.MeshStandardMaterial({ color: 0xec7a68, roughness: 0.7 });
  materials.teal = new THREE.MeshStandardMaterial({ color: 0x49b7b0, roughness: 0.7 });
  materials.amber = new THREE.MeshStandardMaterial({ color: 0xffb347, roughness: 0.7 });
  materials.boatWhite = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.45, envMapIntensity: 0.6 });
  materials.boatNavy = new THREE.MeshStandardMaterial({ color: 0x263a52, roughness: 0.5, envMapIntensity: 0.5 });

  const bucket = (name: string): Bucket => {
    let b = buckets.get(name);
    if (!b) {
      b = new Bucket();
      buckets.set(name, b);
    }
    return b;
  };

  const box: CityKit['box'] = (name, cx, cy, cz, w, h, d, rot) => {
    const uv = UV_UNITS[name] ?? { u: 3, v: 3 };
    bucket(name).add(
      new THREE.BoxGeometry(w, h, d),
      matrixAt(cx, cy, cz, rot?.rx ?? 0, rot?.ry ?? 0, rot?.rz ?? 0),
      uv.u,
      uv.v,
    );
  };

  const cyl: CityKit['cyl'] = (name, cx, cy, cz, rTop, rBot, h, radial = 12) => {
    const uv = UV_UNITS[name] ?? { u: 3, v: 3 };
    bucket(name).add(new THREE.CylinderGeometry(rTop, rBot, h, radial), matrixAt(cx, cy, cz), uv.u, uv.v);
  };

  const cone4: CityKit['cone4'] = (name, cx, baseY, cz, w, h, d) => {
    const g = new THREE.ConeGeometry(1, 1, 4, 1);
    g.translate(0, 0.5, 0);
    const uv = UV_UNITS[name] ?? { u: 3, v: 3 };
    bucket(name).add(g, matrixAt(cx, baseY, cz, 0, Math.PI / 4, 0, w / 1.4142, h, d / 1.4142), uv.u, uv.v);
  };

  const disc: CityKit['disc'] = (name, cx, topY, cz, rx, rz, thickness = 0.12) => {
    const uv = UV_UNITS[name] ?? { u: 3, v: 3 };
    const g = new THREE.CylinderGeometry(1, 1, thickness, 44);
    bucket(name).add(g, matrixAt(cx, topY - thickness / 2, cz, 0, 0, 0, rx, 1, rz), uv.u, uv.v);
  };

  const addGeo: CityKit['addGeo'] = (name, geometry, matrix) => {
    const uv = UV_UNITS[name] ?? { u: 3, v: 3 };
    bucket(name).add(geometry, matrix, uv.u, uv.v);
  };

  const addPalm: CityKit['addPalm'] = (x, z, y = 0.62, s = 1) => {
    palms.push({ x, z, y, s, rot: rng() * Math.PI * 2 });
  };

  const addTree: CityKit['addTree'] = (x, z, y = 0.62, s = 1, pink = false) => {
    trees.push({ x, z, y, s, rot: rng() * Math.PI * 2, pink });
  };

  const buildStaticMeshes = () => {
    const casters = new Set([
      'glass0', 'glass1', 'glass2', 'glass3', 'stucco0', 'stucco1', 'stucco2', 'stucco3',
      'brick', 'warehouse', 'trim', 'roof', 'terracotta', 'darkMetal', 'coral', 'teal', 'amber',
      'wood', 'boatWhite', 'boatNavy',
    ]);
    const noShadow = new Set(['marking', 'pond', 'pool', 'emissive']);
    for (const [name, b] of buckets) {
      const geo = b.build();
      if (!geo) continue;
      const mat = materials[name];
      if (!mat) {
        geo.dispose();
        continue;
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `bucket-${name}`;
      if (quality.shadows && !noShadow.has(name)) {
        mesh.castShadow = casters.has(name);
        mesh.receiveShadow = true;
      }
      if (name === 'marking') mesh.renderOrder = 1;
      root.add(mesh);
    }
  };

  return {
    quality,
    root,
    rng,
    rand,
    materials,
    textures,
    bucket,
    box,
    cyl,
    cone4,
    disc,
    addGeo,
    addPalm,
    addTree,
    buildStaticMeshes,
    palms,
    trees,
    lamps,
  };
}
