import * as THREE from 'three';
import { ISLAND, LEVELS } from './layout';
import { matrixAt, type CityKit } from './kit';
import { signTexture } from './textures';

/* -------------------------------------------------------------------------- */
/*  01 — Marina Garage (Workshops)                                            */
/* -------------------------------------------------------------------------- */

export function addMarinaGarage(kit: CityKit): void {
  const by = 0.55;
  const cx = -60;
  const zc = 0.9;

  // brick hall
  kit.box('warehouse', cx, by + 3.4, zc, 16, 6.8, 9.4);
  kit.box('trim', cx, by + 6.95, zc, 16.9, 0.7, 10.2);
  kit.box('roof', cx, by + 7.35, zc, 15.4, 0.22, 8.6);
  kit.box('trim', cx, by + 0.5, zc, 16.3, 1.0, 9.6);

  // three warm garage bays facing the forecourt (south)
  const front = zc + 4.7;
  for (const dx of [-5.3, 0, 5.3]) {
    kit.box('darkMetal', cx + dx, by + 2.3, front + 0.06, 3.6, 3.5, 0.14);
    kit.box('emissive', cx + dx, by + 2.35, front + 0.14, 2.7, 1.5, 0.05);
    kit.box('trim', cx + dx, by + 4.12, front + 0.14, 4.0, 0.28, 0.22);
    kit.box('trim', cx + dx - 1.95, by + 2.4, front + 0.14, 0.22, 3.7, 0.22);
    kit.box('trim', cx + dx + 1.95, by + 2.4, front + 0.14, 0.22, 3.7, 0.22);
  }
  // coral awning across the bays
  kit.box('coral', cx, by + 4.75, front + 0.8, 13.4, 0.24, 1.9, { rx: 0.2 });

  // roof sign
  const signMat = new THREE.MeshBasicMaterial({
    map: signTexture('Marina Garage', '#ffb65e'),
    transparent: true,
    toneMapped: false,
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 2.5), signMat);
  sign.position.set(cx, by + 8.9, front - 0.55);
  sign.renderOrder = 4;
  kit.root.add(sign);
  kit.box('darkMetal', cx, by + 8.55, front - 0.75, 11.0, 0.18, 0.24);
  kit.box('darkMetal', cx - 4.9, by + 8.0, front - 0.75, 0.2, 1.4, 0.24);
  kit.box('darkMetal', cx + 4.9, by + 8.0, front - 0.75, 0.2, 1.4, 0.24);

  // rooftop water tank + AC
  kit.cyl('trim', cx + 5.6, by + 8.3, zc - 2.4, 1.0, 1.0, 2.2, 12);
  kit.box('darkMetal', cx - 5.6, by + 7.85, zc - 2.6, 2.0, 1.0, 1.6);

  // forecourt planters + palms
  for (const [px, pz] of [[-66.4, 8.2], [-53.6, 8.2], [-67.4, 11.0], [-52.6, 11.0]] as const) {
    kit.box('trim', px, 0.72, pz, 2.2, 0.35, 2.2);
    kit.addPalm(px, pz, 0.86, 0.88);
  }
  kit.box('grass', -60, 0.63, 10.6, 7.0, 0.06, 1.5);
}

/* -------------------------------------------------------------------------- */
/*  02 — Skyline Amphitheatre (Speaker Sessions)                              */
/* -------------------------------------------------------------------------- */

export function addAmphitheatre(kit: CityKit): void {
  const cx = 24;
  const cz = -53.4;
  const by = LEVELS.block;

  // circular plaza
  kit.disc('paving', cx, by + 0.05, cz, 10.0, 10.0, 0.08);

  // stage + back wall (north side, facing south toward the seating)
  kit.box('wood', cx, 1.15, -59.2, 10.4, 0.9, 4.4);
  kit.box('emissive', cx, 1.62, -56.98, 9.4, 0.18, 0.08);
  kit.box('trim', cx, 4.2, -61.0, 10.8, 7.4, 0.5);
  kit.box('emissive', cx, 6.4, -60.72, 8.8, 0.32, 0.05);
  kit.box('emissive', cx, 4.4, -60.72, 8.8, 0.22, 0.05);

  // tilted canopy over the stage + slim supports
  kit.box('trim', cx, 8.55, -58.6, 11.8, 0.4, 6.8, { rx: -0.2 });
  kit.box('emissive', cx, 8.28, -55.6, 10.4, 0.14, 0.2);
  for (const px of [cx - 5.4, cx + 5.4]) {
    for (const pz of [-60.9, -56.4]) {
      kit.box('darkMetal', px, 4.6, pz, 0.24, 7.9, 0.24);
    }
  }

  // terraced semicircular seating (opens toward the stage in the north)
  const seatCenterZ = -55.6;
  const rings: Array<[number, number, number]> = [
    [3.8, 5.2, 0.95],
    [5.4, 6.7, 1.24],
    [6.9, 8.1, 1.53],
    [8.3, 9.45, 1.82],
  ];
  for (const [inner, outer, y] of rings) {
    const g = new THREE.RingGeometry(inner, outer, 44, 1, Math.PI, Math.PI);
    g.rotateX(-Math.PI / 2);
    kit.addGeo('trim', g, matrixAt(cx, y, seatCenterZ));
    const gOuter = new THREE.RingGeometry(outer, outer + 0.14, 44, 1, Math.PI, Math.PI);
    gOuter.rotateX(-Math.PI / 2);
    kit.addGeo('darkMetal', gOuter, matrixAt(cx, y - 0.14, seatCenterZ));
  }
  // central aisle steps
  for (let i = 0; i < 4; i++) {
    kit.box('paving', cx, 0.86 + i * 0.3, seatCenterZ + 3.9 + i * 1.25, 2.2, 0.16, 1.2);
  }

  // light towers
  for (const px of [18.0, 30.0]) {
    kit.box('darkMetal', px, 4.7, -60.4, 0.22, 8.4, 0.22);
    kit.box('emissive', px, 8.95, -60.4, 0.8, 0.5, 0.5);
  }

  // plaza planting
  for (const [px, pz, s] of [
    [15.7, -58.9, 0.95],
    [32.3, -58.9, 0.95],
    [15.4, -44.4, 1.0],
    [32.6, -44.4, 1.0],
  ] as const) {
    kit.addPalm(px, pz, by + 0.06, s);
  }
  kit.box('grass', 16.6, by + 0.07, -48.5, 2.4, 0.06, 5.6);
  kit.box('grass', 31.4, by + 0.07, -48.5, 2.4, 0.06, 5.6);
}

/* -------------------------------------------------------------------------- */
/*  03 — Coral Isle Hall (Hackathons)                                         */
/* -------------------------------------------------------------------------- */

export function addCoralIsle(kit: CityKit): void {
  const ix = ISLAND.x;
  const iz = ISLAND.z;

  // sand rim + grass top
  kit.disc('sand', ix, 0.36, iz, ISLAND.rx + 3.4, ISLAND.rz + 3.4, 0.95);
  kit.disc('grass', ix, 0.62, iz, ISLAND.rx, ISLAND.rz, 0.6);

  // driveway from the bridge landing to the forecourt and the hall steps
  kit.box('paving', 92.7, 0.66, -11.3, 5.8, 0.07, 3.5, { ry: -0.52 });
  kit.box('paving', 95.7, 0.66, -8.5, 4.6, 0.07, 3.9, { ry: -0.72 });
  kit.disc('paving', 95.0, 0.68, -8.5, 4.3, 4.1, 0.08);

  // hall
  const hx = 108;
  const hz = -6;
  const by = 0.62;
  kit.box('trim', hx, by + 0.6, hz, 21, 1.2, 14);
  kit.box('trim', hx - 10.9, by + 0.45, hz, 1.8, 0.85, 8.4);
  kit.box('trim', hx - 11.8, by + 0.22, hz, 1.4, 0.45, 7.2);
  // main body
  kit.box('stucco0', hx, by + 1.2 + 3.6, hz, 16, 7.2, 10.4);
  // corner pilasters
  for (const zz of [-5.0, 5.0]) {
    kit.box('trim', hx + 7.9, by + 4.9, hz + zz, 1.0, 7.6, 0.7);
    kit.box('trim', hx - 7.9, by + 4.9, hz + zz, 1.0, 7.6, 0.7);
  }
  // west colonnade
  for (let i = 0; i < 6; i++) {
    kit.cyl('trim', hx - 8.9, by + 1.2 + 3.1, hz - 4.0 + i * 1.6, 0.36, 0.42, 6.2, 10);
  }
  kit.box('trim', hx - 8.9, by + 8.25, hz, 1.5, 1.0, 10.9);
  // warm entrance glow under the colonnade
  kit.box('emissive', hx - 8.06, by + 4.3, hz, 0.1, 3.6, 2.6);

  // terracotta hip roof, drum + dome + lantern
  kit.cone4('terracotta', hx, by + 8.9, hz, 17.8, 4.6, 12.2);
  kit.cyl('trim', hx, by + 10.2, hz, 3.5, 3.5, 2.0, 22);
  const dome = new THREE.SphereGeometry(3.35, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  kit.addGeo('trim', dome, matrixAt(hx, by + 11.2, hz));
  kit.cyl('trim', hx, by + 14.9, hz, 0.55, 0.75, 1.8, 10);
  kit.cone4('terracotta', hx, by + 15.8, hz, 1.3, 1.9, 1.3);

  // lush island garden
  const palms: Array<[number, number, number]> = [
    [90.6, -3.6, 1.05], [91.2, -15.4, 1.0], [96.6, 1.6, 0.95], [99.2, -16.4, 1.1],
    [116.2, -18.2, 1.05], [120.6, -10.4, 1.0], [120.2, -1.2, 1.05], [114.0, 5.2, 0.95],
    [101.4, 4.8, 1.0], [88.8, -8.6, 0.9],
  ];
  for (const [px, pz, s] of palms) kit.addPalm(px, pz, 0.64, s);
  const trees: Array<[number, number, boolean]> = [
    [93.0, -16.2, true], [98.4, 2.6, true], [103.2, 5.4, false], [117.2, -16.6, true],
    [121.0, -5.6, false], [101.8, -17.4, false], [99.4, 3.4, false], [110.0, 5.8, true],
  ];
  for (const [px, pz, pink] of trees) kit.addTree(px, pz, 0.64, 0.95, pink);

  // island lamps
  for (const [lx, lz] of [[91.6, -10.6], [96.8, -3.0], [100.4, -14.0], [116.6, -1.0], [99.4, 2.0]] as const) {
    kit.lamps.push({ x: lx, y: 0.66, z: lz, yaw: 0, scale: 0.85, kind: 'street' });
  }
  // low hedge ring near the garden edge
  for (const [hx2, hz2] of [[93.2, -13.4], [94.4, 0.2], [108.2, 4.6], [119.2, 2.6]] as const) {
    kit.box('grass', hx2, 0.74, hz2, 3.2, 0.3, 1.0);
  }
}

/* -------------------------------------------------------------------------- */
/*  04 — Palm Terrace (Internship Talks)                                      */
/* -------------------------------------------------------------------------- */

export function addPalmTerrace(kit: CityKit): void {
  const x = -4;
  const by = 0.55;

  // four terraces stepping down to the south
  // tier 1: z 20.2..32.2
  kit.box('stucco0', x, by + 2.25, 26.2, 16, 4.5, 12);
  kit.box('trim', x, by + 4.55, 26.2, 16.9, 0.5, 12.8);
  // tier 2: z 20.2..29.2
  kit.box('stucco1', x, by + 4.8 + 2.1, 24.7, 14.6, 4.2, 9);
  kit.box('trim', x, by + 9.1, 24.7, 15.3, 0.45, 9.7);
  // tier 3: z 20.2..26.2
  kit.box('stucco0', x, by + 9.35 + 1.95, 23.2, 13.0, 3.9, 6.0);
  kit.box('trim', x, by + 13.35, 23.2, 13.6, 0.4, 6.6);
  // tier 4: z 20.2..23.8
  kit.box('stucco1', x, by + 13.55 + 1.75, 22.0, 11.2, 3.5, 3.6);
  kit.box('trim', x, by + 17.2, 22.0, 11.8, 0.4, 4.1);

  // pool on the tier-1 roof
  kit.box('trim', x + 2.2, by + 4.86, 30.7, 7.2, 0.12, 2.0);
  kit.box('pool', x + 2.2, by + 4.95, 30.7, 6.2, 0.08, 1.35);
  // pergola on the tier-2 roof
  for (const px of [-4.4, -1.6, 1.6]) {
    for (const pz of [27.0, 28.6]) kit.box('trim', x + px, by + 10.55, pz, 0.22, 2.4, 0.22);
  }
  for (let i = 0; i < 6; i++) kit.box('wood', x - 4.4 + i * 1.05, by + 11.8, 27.8, 0.52, 0.14, 2.3);
  // rooftop sun deck
  kit.box('trim', x, by + 17.45, 21.9, 8.8, 0.24, 2.4);
  for (const px of [-3.4, 0, 3.4]) kit.box('trim', x + px, by + 18.5, 21.5, 0.2, 1.8, 0.2);
  for (let i = 0; i < 5; i++) kit.box('wood', x - 3.2 + i * 1.6, by + 19.45, 21.5, 0.42, 0.12, 3.0);

  // terrace balustrades
  const tiers: Array<[number, number, number]> = [
    [by + 4.8, 32.2, 16],
    [by + 9.35, 29.2, 14.6],
    [by + 13.55, 26.2, 13.0],
  ];
  for (const [ty, tz, tw] of tiers) {
    kit.box('trim', x, ty + 0.88, tz + 0.12, tw - 0.5, 0.14, 0.16);
    for (let i = -3; i <= 3; i++) {
      kit.box('trim', x + (i * (tw - 1.2)) / 6, ty + 0.46, tz + 0.12, 0.09, 0.86, 0.12);
    }
  }

  // entrance glow, coral canopy and steps
  kit.box('emissive', x, by + 1.7, 32.26, 10.4, 1.5, 0.08);
  kit.box('coral', x, by + 3.05, 32.95, 8.8, 0.22, 1.6, { rx: 0.18 });
  kit.box('trim', x, by + 0.25, 33.5, 10, 0.36, 1.4);
  kit.box('trim', x, by + 0.12, 34.0, 11, 0.28, 1.0);
  for (const px of [-4.6, 4.6]) kit.box('trim', x + px, by + 2.4, 32.5, 0.36, 3.8, 0.36);

  // landmark sign
  const signMat = new THREE.MeshBasicMaterial({
    map: signTexture('Palm Terrace', '#ff9d8a'),
    transparent: true,
    toneMapped: false,
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.75), signMat);
  sign.position.set(x, by + 3.95, 32.42);
  sign.renderOrder = 4;
  kit.root.add(sign);

  // forecourt lawns and palms (marker at x=-4, z=38 stays clear)
  kit.box('grass', -11.2, 0.63, 36.4, 5.0, 0.06, 8.0);
  kit.box('grass', 3.2, 0.63, 36.4, 4.6, 0.06, 8.0);
  for (const [px, pz, s] of [
    [-11.8, 39.6, 1.1], [-10.0, 35.0, 0.92], [3.9, 39.4, 1.15], [2.4, 34.6, 0.9],
    [-12.2, 33.6, 0.95], [4.4, 33.4, 0.95],
  ] as const) {
    kit.addPalm(px, pz, 0.66, s);
  }
  kit.addTree(-10.4, 38.0, 0.66, 0.85, true);
  kit.addTree(3.0, 37.4, 0.66, 0.8, false);
  kit.lamps.push({ x: -13.0, y: 0.66, z: 41.0, yaw: 0, scale: 0.85, kind: 'street' });
  kit.lamps.push({ x: 5.0, y: 0.66, z: 41.0, yaw: 0, scale: 0.85, kind: 'street' });
}
