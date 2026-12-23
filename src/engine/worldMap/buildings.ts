import { AVENUES_Z, LEVELS, STREETS_X, STREET_HALF, AVENUE_HALF } from './layout';
import { type CityKit } from './kit';

/** Building footprints sit just below the block slab surface (no gaps). */
const BY = 0.55;

/* -------------------------------------------------------------------------- */
/*  Skyscrapers                                                               */
/* -------------------------------------------------------------------------- */

export function addTower(
  kit: CityKit,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  style: number,
  variant: number,
): void {
  const by = BY;
  const ph = 5.0;
  const gk = `glass${variant % 4}`;

  // podium + dark plinth
  kit.box('trim', x, by + ph / 2, z, w + 1.6, ph, d + 1.6);
  kit.box('darkMetal', x, by + 0.55, z, w + 1.8, 1.1, d + 1.8);
  // warm retail strips around the podium
  const sy = by + 2.15;
  kit.box('emissive', x, sy, z + d / 2 + 0.84, w * 0.74, 1.15, 0.06);
  kit.box('emissive', x, sy, z - d / 2 - 0.84, w * 0.74, 1.15, 0.06);
  kit.box('emissive', x + w / 2 + 0.84, sy, z, 0.06, 1.15, d * 0.62);
  kit.box('emissive', x - w / 2 - 0.84, sy, z, 0.06, 1.15, d * 0.62);
  // podium roof ledge
  kit.box('trim', x, by + ph + 0.25, z, w + 2.1, 0.5, d + 2.1);

  const baseTop = by + ph + 0.5;
  const bodyH = Math.max(8, h - ph);

  if (style === 0) {
    // slender slab with corner piers and spire
    kit.box(gk, x, baseTop + bodyH / 2, z, w, bodyH, d);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        kit.box('trim', x + sx * (w / 2), baseTop + bodyH / 2, z + sz * (d / 2), 0.5, bodyH, 0.5);
      }
    }
    const topY = baseTop + bodyH;
    kit.box('darkMetal', x, topY + 1.2, z, w * 0.74, 2.4, d * 0.74);
    kit.box('emissive', x, topY - 1.0, z, w * 0.82, 0.55, d * 0.82);
    kit.cyl('darkMetal', x, topY + 7.4, z, 0.12, 0.24, 10, 6);
  } else if (style === 1) {
    // stepped setbacks
    const h1 = bodyH * 0.6;
    const h2 = bodyH * 0.26;
    const h3 = bodyH * 0.14;
    kit.box(gk, x, baseTop + h1 / 2, z, w, h1, d);
    kit.box('trim', x, baseTop + h1 + 0.2, z, w + 0.5, 0.45, d + 0.5);
    kit.box(gk, x, baseTop + h1 + 0.42 + h2 / 2, z, w * 0.74, h2, d * 0.74);
    kit.box('trim', x, baseTop + h1 + h2 + 0.62, z, w * 0.76 + 0.4, 0.4, d * 0.76 + 0.4);
    kit.box(gk, x, baseTop + h1 + h2 + 0.82 + h3 / 2, z, w * 0.5, h3, d * 0.5);
    const topY = baseTop + bodyH;
    kit.box('emissive', x, topY - 1.2, z, w * 0.56, 0.5, d * 0.56);
    kit.box('trim', x, topY + 0.5, z, w * 0.42, 0.9, d * 0.42);
    kit.cyl('darkMetal', x, topY + 5.2, z, 0.12, 0.22, 9, 6);
  } else if (style === 2) {
    // twin wings with a skybridge
    const wingW = (w - 2.2) / 2;
    const hA = bodyH * 0.88;
    const hB = bodyH;
    const xA = x - wingW / 2 - 1.1;
    const xB = x + wingW / 2 + 1.1;
    kit.box(gk, xA, baseTop + hA / 2, z, wingW, hA, d);
    kit.box(gk, xB, baseTop + hB / 2, z, wingW, hB, d);
    kit.box('trim', xA, baseTop + hA + 0.3, z, wingW * 0.8, 0.6, d * 0.8);
    kit.box('trim', xB, baseTop + hB + 0.3, z, wingW * 0.8, 0.6, d * 0.8);
    kit.box('emissive', xA, baseTop + hA - 1.0, z, wingW * 0.9, 0.5, d * 0.9);
    kit.box('emissive', xB, baseTop + hB - 1.0, z, wingW * 0.9, 0.5, d * 0.9);
    const bridgeY = baseTop + bodyH * 0.64;
    kit.box('trim', x, bridgeY, z, 2.6, 1.8, d * 0.42);
    kit.box('emissive', x, bridgeY, z, 1.9, 0.35, d * 0.43);
    kit.cyl('darkMetal', xB, baseTop + hB + 4.8, z, 0.1, 0.18, 8, 6);
  } else {
    // deco tower with a pyramid crown
    const h1 = bodyH * 0.58;
    const h2 = bodyH * 0.26;
    const h3 = bodyH * 0.12;
    kit.box(gk, x, baseTop + h1 / 2, z, w, h1, d);
    kit.box('trim', x, baseTop + h1 + 0.15, z, w + 0.4, 0.4, d + 0.4);
    kit.box(gk, x, baseTop + h1 + 0.35 + h2 / 2, z, w * 0.8, h2, d * 0.8);
    kit.box('trim', x, baseTop + h1 + h2 + 0.5, z, w * 0.82 + 0.3, 0.35, d * 0.82 + 0.3);
    kit.box(gk, x, baseTop + h1 + h2 + 0.68 + h3 / 2, z, w * 0.58, h3, d * 0.58);
    const base = baseTop + bodyH;
    const crownH = 5.2 + (variant % 3);
    kit.cone4('terracotta', x, base, z, w * 0.52, crownH, d * 0.52);
    kit.cyl('darkMetal', x, base + crownH + 3.0, z, 0.1, 0.18, 6.5, 6);
    kit.box('emissive', x, base - 0.8, z, w * 0.62, 0.45, d * 0.62);
  }
}

/* -------------------------------------------------------------------------- */
/*  Stucco / brick mid-rise buildings                                         */
/* -------------------------------------------------------------------------- */

export function addBuilding(
  kit: CityKit,
  kind: 'stucco' | 'brick',
  x: number,
  z: number,
  w: number,
  d: number,
  floors: number,
  variant: number,
  seed: number,
): void {
  const by = BY;
  const fh = kind === 'brick' ? 3.35 : 3.1;
  const h = floors * fh + 0.6;
  const key = kind === 'brick' ? 'brick' : `stucco${variant % 4}`;

  kit.box(key, x, by + h / 2, z, w, h, d);
  // plinth, belt course, cornice, roof cap
  kit.box('trim', x, by + 0.35, z, w + 0.4, 0.7, d + 0.4);
  kit.box('trim', x, by + fh, z, w + 0.22, 0.22, d + 0.22);
  kit.box('trim', x, by + h - 0.3, z, w + 0.95, 0.7, d + 0.95);
  kit.box('roof', x, by + h + 0.25, z, w - 0.4, 0.3, d - 0.4);

  // front balconies on the south face
  const balc = Math.min(floors - 1, 2);
  for (let i = 1; i <= balc; i++) {
    const fy = by + i * fh;
    const bw = w * 0.58;
    kit.box('trim', x, fy + 0.18, z + d / 2 + 0.5, bw, 0.16, 1.0);
    kit.box('trim', x, fy + 0.86, z + d / 2 + 0.96, bw, 0.62, 0.1);
    kit.box('trim', x - bw / 2, fy + 0.6, z + d / 2 + 0.5, 0.1, 0.85, 1.0);
    kit.box('trim', x + bw / 2, fy + 0.6, z + d / 2 + 0.5, 0.1, 0.85, 1.0);
  }

  // ground-floor shop glow + awning
  kit.box('emissive', x, by + fh * 0.56, z + d / 2 + 0.05, w * 0.72, fh * 0.42, 0.07);
  kit.box(
    seed % 3 === 0 ? 'coral' : seed % 3 === 1 ? 'teal' : 'trim',
    x,
    by + fh * 0.86,
    z + d / 2 + 0.62,
    Math.min(w * 0.52, 6.4),
    0.2,
    1.15,
    { rx: 0.16 },
  );

  // corner pilasters on taller buildings
  if (floors >= 3) {
    kit.box('trim', x - w / 2 + 0.2, by + h / 2, z + d / 2 + 0.06, 0.45, h - 1.2, 0.3);
    kit.box('trim', x + w / 2 - 0.2, by + h / 2, z + d / 2 + 0.06, 0.45, h - 1.2, 0.3);
  }

  // rooftop life
  const top = by + h + 0.4;
  if (seed % 3 === 0 && w > 7) {
    const px = x + w * 0.1;
    const pz = z - d * 0.1;
    const pw = w * 0.46;
    const pd = d * 0.34;
    kit.box('trim', px, top + 0.12, pz, pw + 0.5, 0.16, pd + 0.5);
    kit.box('pool', px, top + 0.22, pz, pw, 0.08, pd);
  } else {
    kit.box('darkMetal', x - w * 0.2, top + 0.55, z - d * 0.16, 2.0, 1.1, 1.5);
    kit.box('darkMetal', x + w * 0.22, top + 0.4, z + d * 0.08, 1.2, 0.8, 1.2);
    if (seed % 4 === 1) kit.cyl('trim', x + w * 0.05, top + 1.3, z - d * 0.22, 0.8, 0.8, 2.2, 10);
  }
}

/* -------------------------------------------------------------------------- */
/*  Small plaza landmark (museum / civic hall)                                */
/* -------------------------------------------------------------------------- */

export function addCivic(kit: CityKit, x: number, z: number): void {
  const by = BY;
  kit.box('trim', x, by + 0.45, z, 17, 0.9, 12);
  kit.box('trim', x, by + 0.25, z + 8.4, 10, 0.5, 2.0);
  kit.box('trim', x, by + 0.55, z + 8.2, 10, 0.5, 1.4);
  kit.box('trim', x, by + 0.85, z + 8.0, 10, 0.5, 0.8);
  kit.box('stucco0', x, by + 0.9 + 3.4, z, 13.5, 6.8, 9.2);
  kit.box('trim', x, by + 8.05, z + 0.2, 15.4, 0.7, 11.0);
  for (let i = 0; i < 6; i++) {
    kit.cyl('trim', x - 5.6 + i * 2.24, by + 3.8, z + 5.5, 0.34, 0.4, 5.8, 10);
  }
  kit.cone4('terracotta', x, by + 8.4, z, 15.2, 2.6, 12.0);
  kit.box('emissive', x, by + 2.6, z + 4.66, 3.0, 3.0, 0.08);
  kit.box('emissive', x, by + 1.38, z + 8.9, 5.0, 0.12, 0.1);
  kit.addPalm(x - 7.6, z + 7.2, LEVELS.block + 0.02, 1.0);
  kit.addPalm(x + 7.6, z + 7.2, LEVELS.block + 0.02, 1.0);
  kit.addTree(x - 4.8, z - 6.4, LEVELS.block + 0.02, 0.9);
  kit.addTree(x + 4.8, z - 6.4, LEVELS.block + 0.02, 0.9);
}

/* -------------------------------------------------------------------------- */
/*  Central park                                                              */
/* -------------------------------------------------------------------------- */

export function addPark(kit: CityKit, x0: number, x1: number, z0: number, z1: number): void {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  // lawn
  kit.box('grass', cx, LEVELS.block + 0.02, cz, x1 - x0 - 1.2, 0.08, z1 - z0 - 1.2);
  // pond
  kit.disc('pond', cx - 3.0, LEVELS.ground + 0.07, cz - 2.4, 5.6, 3.8, 0.06);
  // paths
  kit.box('paving', cx - 3.0, LEVELS.ground + 0.03, z1 - 6.2, 2.4, 0.06, 11.0);
  kit.box('paving', cx - 3.0, LEVELS.ground + 0.03, cz + 2.6, 18.0, 0.06, 2.2);
  // benches
  for (const [bx, bz] of [
    [cx - 8.2, cz + 4.2],
    [cx + 2.4, cz + 4.2],
    [cx - 8.0, cz - 6.6],
    [cx + 2.0, cz - 6.6],
  ]) {
    kit.box('wood', bx, LEVELS.ground + 0.32, bz, 2.0, 0.16, 0.55);
    kit.box('darkMetal', bx - 0.8, LEVELS.ground + 0.16, bz, 0.16, 0.34, 0.5);
    kit.box('darkMetal', bx + 0.8, LEVELS.ground + 0.16, bz, 0.16, 0.34, 0.5);
  }
  // trees + palms in a loose ring
  const ring = [
    [-9.5, -7.5], [-3.0, -8.4], [4.2, -7.0], [7.8, -1.8], [8.2, 5.4], [2.6, 7.6],
    [-4.2, 8.0], [-9.6, 6.0], [-10.0, -0.6], [-6.2, 3.4],
  ];
  ring.forEach(([dx, dz], i) => {
    if (i === 9) kit.addPalm(cx + dx, cz + dz, LEVELS.ground + 0.04, 1.0);
    else kit.addTree(cx + dx * 0.92, cz + dz * 0.92, LEVELS.ground + 0.04, 0.85 + (i % 3) * 0.12, i === 3 || i === 6);
  });
  for (const [dx, dz] of [
    [-9.2, 7.6], [7.6, -7.8], [7.9, 7.8], [-8.6, -8.0],
  ]) {
    kit.addPalm(cx + dx, cz + dz, LEVELS.ground + 0.04, 1.05);
  }
  // park lamps glow via warm markers? Add two bench-side lamps through the kit lamps list
  for (const [lx, lz] of [
    [cx - 6.0, cz + 5.4],
    [cx + 4.4, cz - 5.2],
  ]) {
    kit.lamps.push({ x: lx, y: LEVELS.ground + 0.04, z: lz, yaw: 0, scale: 0.82, kind: 'street' });
  }
}

/* -------------------------------------------------------------------------- */
/*  City block fill                                                           */
/* -------------------------------------------------------------------------- */

function twinTowers(
  kit: CityKit,
  ix0: number,
  ix1: number,
  iz0: number,
  iz1: number,
  hA: number,
  hB: number,
  styles: [number, number],
  variantA: number,
): void {
  const w = 8.5;
  const d = Math.min(11.6, iz1 - iz0 - 4.4);
  const gap = 1.6;
  const spare = ix1 - ix0 - 2 * w - gap;
  const xA = ix0 + w / 2 + spare * 0.16;
  const xB = ix1 - w / 2 - spare * 0.16;
  const cz = (iz0 + iz1) / 2;
  addTower(kit, xA, cz + 0.5, w, d, hA, styles[0], variantA);
  addTower(kit, xB, cz - 0.3, w, d, hB, styles[1], (variantA + 1 + (hB > 70 ? 1 : 0)) % 4);
}

function buildingRow(
  kit: CityKit,
  c: number,
  r: number,
  ix0: number,
  ix1: number,
  iz0: number,
  iz1: number,
  floorsList: number[],
  kind: 'stucco' | 'brick',
  depth = 10.5,
): void {
  const n = floorsList.length;
  const gap = 2.1;
  const totalW = ix1 - ix0;
  const bw = (totalW - gap * (n - 1)) / n;
  const zc = iz0 + depth / 2 + 0.7;
  for (let i = 0; i < n; i++) {
    const x = ix0 + bw / 2 + i * (bw + gap);
    const variant = (c + r + i) % 4;
    const seed = c * 17 + r * 31 + i * 7;
    const bd = depth + ((seed % 3) - 1) * 0.5;
    addBuilding(kit, kind, x, zc, bw, bd, floorsList[i], variant, seed);

    // planted front yard
    const yardZ = zc + bd / 2 + 1.25;
    const yardD = Math.min(3.4, iz1 - yardZ - 0.2);
    if (yardD > 1.0) {
      kit.box('grass', x, LEVELS.ground + 0.01, yardZ + yardD / 2, bw - 0.5, 0.07, yardD);
      if (i % 2 === 0) kit.addPalm(x - bw * 0.24, yardZ + yardD * 0.55, LEVELS.ground + 0.05, 0.82 + (seed % 3) * 0.1);
      if (seed % 3 === 0) kit.addTree(x + bw * 0.24, yardZ + yardD * 0.5, LEVELS.ground + 0.05, 0.78, seed % 2 === 0);
      if (seed % 4 === 0 && bw > 7.6 && yardD > 2.4) {
        const pw = Math.min(bw * 0.4, 4.2);
        const pd = Math.min(yardD * 0.52, 1.7);
        kit.box('trim', x + bw * 0.16, LEVELS.ground + 0.06, yardZ + yardD * 0.5, pw, 0.1, pd);
        kit.box('pool', x + bw * 0.16, LEVELS.ground + 0.115, yardZ + yardD * 0.5, pw - 0.6, 0.06, pd - 0.5);
      }
    }
  }
}

export function fillBlocks(
  kit: CityKit,
  special: (c: number, r: number, ix0: number, ix1: number, iz0: number, iz1: number) => boolean,
): void {
  for (let c = 0; c < STREETS_X.length - 1; c++) {
    for (let r = 0; r < AVENUES_Z.length - 1; r++) {
      const sx0 = STREETS_X[c] + STREET_HALF;
      const sx1 = STREETS_X[c + 1] - STREET_HALF;
      const az0 = AVENUES_Z[r] + AVENUE_HALF;
      const az1 = AVENUES_Z[r + 1] - AVENUE_HALF;
      const ix0 = sx0 + 1.6;
      const ix1 = sx1 - 1.6;
      const iz0 = az0 + 1.6;
      const iz1 = az1 - 1.6;

      if (special(c, r, ix0, ix1, iz0, iz1)) continue;

      // row 0 — downtown core towers
      if (r === 0) {
        const plan: Array<[number, number, [number, number], number]> = [
          [30, 46, [3, 1], 0],
          [44, 64, [0, 1], 1],
          [58, 84, [1, 3], 2],
          [52, 76, [0, 1], 3],
          [70, 96, [1, 2], 1],
        ];
        const [hA, hB, styles, va] = plan[c];
        twinTowers(kit, ix0, ix1, iz0, iz1, hA, hB, styles, va);
      } else if (r === 1) {
        // row 1 — downtown fringe
        if (c === 0) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [5, 7], 'brick', 11);
        else if (c === 1) twinTowers(kit, ix0, ix1, iz0, iz1, 38, 56, [0, 3], 2);
        else if (c === 2) twinTowers(kit, ix0, ix1, iz0, iz1, 46, 64, [2, 1], 3);
        else if (c === 4) twinTowers(kit, ix0, ix1, iz0, iz1, 44, 72, [3, 0], 1);
      } else if (r === 2) {
        // row 2 — midtown / civic
        if (c === 0) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [4, 6], 'brick', 11);
        else if (c === 1) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [4, 7], 'brick', 11);
        else if (c === 3) addCivic(kit, (ix0 + ix1) / 2 + 1.0, (iz0 + iz1) / 2 - 1.8);
        else if (c === 4) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [5, 7], 'stucco', 11);
      } else if (r === 3) {
        // row 3 — marina and midtown hotels
        if (c === 1) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [4, 5], 'stucco', 10.5);
        else if (c === 2) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [3, 5], 'stucco', 10.5);
        else if (c === 3) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [4, 6], 'stucco', 11);
        else if (c === 4) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [5, 6], 'stucco', 11);
      } else if (r === 4) {
        // row 4 — Palm Heights
        if (c === 0) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [2, 4], 'stucco', 10);
        else if (c === 1) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [3, 4], 'stucco', 10);
        else if (c === 3) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [2, 3, 4], 'stucco', 10.5);
        else if (c === 4) buildingRow(kit, c, r, ix0, ix1, iz0, iz1, [3, 4], 'stucco', 10);
      } else {
        // row 5 — pastel waterfront residences
        const floors: number[] = c === 4 ? [3, 3] : c === 0 ? [2, 3] : [2, 3];
        buildingRow(kit, c, r, ix0, ix1, iz0, iz1, floors, 'stucco', 10);
      }
    }
  }
}

