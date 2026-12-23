import * as THREE from 'three';
import {
  AVENUES_Z, AVENUE_HALF, BRIDGE, EAST_SHORE, LAND, LEVELS, STREETS_X, STREET_HALF, shoreX,
} from './layout';
import { type CityKit } from './kit';
import { groundTexture } from './textures';

/**
 * Ground, beach, roads, intersections, promenade and city blocks.
 * Buildings and landmarks are added on top of these slabs.
 */
export function buildTerrain(kit: CityKit): void {
  const { root, quality } = kit;

  /* ---------------- land base ---------------- */
  kit.box(
    'earth',
    (LAND.x0 + LAND.x1) / 2,
    -0.35,
    (LAND.z0 + LAND.z1) / 2,
    LAND.x1 - LAND.x0,
    1.3,
    LAND.z1 - LAND.z0,
  );

  /* ---------------- south green belt below the highway ---------------- */
  kit.box('paving', -3, 0.36, 77.2, 154, 0.12, 2.9);
  kit.box('grass', -3, 0.35, 87.6, 154, 0.1, 18.0);

  /* ---------------- east promenade + sea wall (split at the bridge) ---------------- */
  const promX = (66.5 + EAST_SHORE) / 2;
  const promW = EAST_SHORE - 66.5;
  const northZ0 = -102;
  const northZ1 = BRIDGE.z - BRIDGE.half - 0.3;
  const southZ0 = BRIDGE.z + BRIDGE.half + 0.3;
  const southZ1 = 98;
  kit.box('paving', promX, 0.44, (northZ0 + northZ1) / 2, promW, 0.28, northZ1 - northZ0);
  kit.box('paving', promX, 0.44, (southZ0 + southZ1) / 2, promW, 0.28, southZ1 - southZ0);
  kit.box('trim', EAST_SHORE + 0.25, 0.62, (northZ0 + northZ1) / 2, 0.5, 0.66, northZ1 - northZ0);
  kit.box('trim', EAST_SHORE + 0.25, 0.62, (southZ0 + southZ1) / 2, 0.5, 0.66, southZ1 - southZ0);

  /* ---------------- west boardwalk ---------------- */
  kit.box('paving', -78.2, 0.44, -2, 3.6, 0.28, 196);

  /* ---------------- curved sandy beach ---------------- */
  {
    const sand = groundTexture('sand');
    sand.anisotropy = quality.anisotropy;
    const cols = [-10, -4.5, -0.8, 3.8, LAND.x0 - 0.05];
    const ys = [-0.8, -0.22, 0.07, 0.3, 0.34];
    const tints: Array<[number, number, number]> = [
      [0.48, 0.52, 0.58],
      [0.6, 0.63, 0.68],
      [0.84, 0.84, 0.84],
      [1, 1, 1],
      [1, 1, 1],
    ];
    const zSteps = 70;
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let zi = 0; zi <= zSteps; zi++) {
      const z = LAND.z0 + ((LAND.z1 - LAND.z0) * zi) / zSteps;
      const s = shoreX(z);
      for (let ci = 0; ci < cols.length; ci++) {
        const x = ci === cols.length - 1 ? LAND.x0 : s + cols[ci];
        positions.push(x, ys[ci], z);
        colors.push(...tints[ci]);
        uvs.push(x / 5, z / 5);
      }
    }
    for (let zi = 0; zi < zSteps; zi++) {
      for (let ci = 0; ci < cols.length - 1; ci++) {
        const a = zi * cols.length + ci;
        const b = a + 1;
        const c = a + cols.length;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: sand,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0,
      envMapIntensity: 0.15,
    });
    const beach = new THREE.Mesh(geo, mat);
    beach.name = 'beach';
    beach.receiveShadow = quality.shadows;
    root.add(beach);
  }

  /* ---------------- road network ---------------- */
  const aveX0 = STREETS_X[0] - 2.4;
  const roadMidY = (LEVELS.land + LEVELS.road) / 2;
  const roadThick = LEVELS.road - LEVELS.land;
  for (const z of AVENUES_Z) {
    const xEnd = z === BRIDGE.z ? EAST_SHORE : STREETS_X[STREETS_X.length - 1] + 2.4;
    kit.box('asphalt', (aveX0 + xEnd) / 2, roadMidY, z, xEnd - aveX0, roadThick, AVENUE_HALF * 2);
    for (let x = aveX0 + 4; x < xEnd - 4; x += 6.5) {
      if (STREETS_X.some((sx) => Math.abs(x - sx) < 5.2)) continue;
      kit.box('marking', x, LEVELS.marking, z, 2.7, 0.02, 0.16);
    }
  }
  const stZ0 = AVENUES_Z[0] - 2.6;
  const stZ1 = AVENUES_Z[AVENUES_Z.length - 1] + 2.6;
  for (const x of STREETS_X) {
    kit.box('asphalt', x, roadMidY, (stZ0 + stZ1) / 2, STREET_HALF * 2, roadThick, stZ1 - stZ0);
    for (let z = stZ0 + 4; z < stZ1 - 4; z += 6.5) {
      if (AVENUES_Z.some((az) => Math.abs(z - az) < 5.2)) continue;
      kit.box('marking', x, LEVELS.marking, z, 0.16, 0.02, 2.7);
    }
  }

  /* ---------------- intersection crosswalks ---------------- */
  for (const sx of STREETS_X) {
    for (const az of AVENUES_Z) {
      // crossing the north-south street (stripes run along z, spaced across x)
      for (const zc of [az + AVENUE_HALF - 0.95, az - AVENUE_HALF + 0.95]) {
        for (let x = sx - 1.9; x <= sx + 1.91; x += 0.95) {
          kit.box('marking', x, LEVELS.marking + 0.002, zc, 0.4, 0.02, 1.7);
        }
      }
      // crossing the east-west avenue (stripes run along x, spaced across z)
      for (const xc of [sx + STREET_HALF - 0.85, sx - STREET_HALF + 0.85]) {
        for (let z = az - 2.35; z <= az + 2.36; z += 0.94) {
          kit.box('marking', xc, LEVELS.marking + 0.002, z, 1.6, 0.02, 0.38);
        }
      }
    }
  }

  /* ---------------- city blocks (raised paving slabs) ---------------- */
  for (let c = 0; c < STREETS_X.length - 1; c++) {
    for (let r = 0; r < AVENUES_Z.length - 1; r++) {
      const x0 = STREETS_X[c] + STREET_HALF;
      const x1 = STREETS_X[c + 1] - STREET_HALF;
      const z0 = AVENUES_Z[r] + AVENUE_HALF;
      const z1 = AVENUES_Z[r + 1] - AVENUE_HALF;
      kit.box(
        'paving',
        (x0 + x1) / 2,
        (LEVELS.land + LEVELS.block) / 2,
        (z0 + z1) / 2,
        x1 - x0,
        LEVELS.block - LEVELS.land,
        z1 - z0,
      );
      // two sidewalk palms at alternating block corners
      const a = (c + r) % 2 === 0;
      kit.addPalm(a ? x0 + 1.0 : x1 - 1.0, z0 + 1.0, LEVELS.block + 0.02, 0.82 + kit.rng() * 0.2);
      kit.addPalm(a ? x1 - 1.0 : x0 + 1.0, z1 - 1.0, LEVELS.block + 0.02, 0.82 + kit.rng() * 0.2);
    }
  }

  /* ---------------- street-side planting ---------------- */
  // east promenade
  for (let z = -88; z <= 92; z += 12.5) {
    if (Math.abs(z - BRIDGE.z) < 6.5) continue;
    kit.addPalm(71.3, z, LEVELS.block + 0.02, 0.95 + kit.rng() * 0.2);
  }
  // west boardwalk
  for (let z = -92; z <= 90; z += 11) {
    kit.addPalm(-78.1, z, LEVELS.block + 0.02, 0.9 + kit.rng() * 0.25);
  }
  // dry sand
  for (const z of [-84, -68, -34, 22, 54, 74, 88]) {
    kit.addPalm(shoreX(z) + 3.2, z, 0.36, 0.8 + kit.rng() * 0.25);
  }
  // south green belt
  for (let x = -68; x <= 66; x += 13.5) {
    kit.addPalm(x, 81.6 + (kit.rng() - 0.5) * 1.6, 0.41, 0.9 + kit.rng() * 0.2);
    if (Math.round(x) % 2 === 0) kit.addTree(x + 5.2, 86.5, 0.41, 0.9 + kit.rng() * 0.25, kit.rng() < 0.2);
  }
  for (let x = -62; x <= 64; x += 17) {
    kit.addTree(x, 95.0, 0.41, 0.8 + kit.rng() * 0.2, false);
  }
}
