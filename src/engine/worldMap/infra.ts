import { AVENUES_Z, AVENUE_HALF, BRIDGE, HIGHWAY, LEVELS, STREETS_X, STREET_HALF, shoreX } from './layout';
import { type CityKit } from './kit';

/* -------------------------------------------------------------------------- */
/*  Elevated coastal highway                                                  */
/* -------------------------------------------------------------------------- */

export function buildHighway(kit: CityKit): void {
  const { box, cyl } = kit;
  const z = HIGHWAY.z;
  const x0 = HIGHWAY.x0;
  const x1 = HIGHWAY.x1;
  const top = HIGHWAY.top;
  const half = HIGHWAY.half;
  const cx = (x0 + x1) / 2;
  const len = x1 - x0;

  // deck + asphalt carriageways
  box('trim', cx, top - 0.4, z, len, 0.8, half * 2);
  box('asphalt', cx, top + 0.03, z + 2.45, len, 0.06, 4.5);
  box('asphalt', cx, top + 0.03, z - 2.45, len, 0.06, 4.5);

  // median + outer barriers
  box('trim', cx, top + 0.5, z, len, 1.0, 0.5);
  box('trim', cx, top + 0.55, z + half - 0.16, len, 1.1, 0.34);
  box('trim', cx, top + 0.55, z - half + 0.16, len, 1.1, 0.34);

  // edge lines + lane dashes
  box('marking', cx, top + 0.065, z + 4.72, len, 0.02, 0.13);
  box('marking', cx, top + 0.065, z - 4.72, len, 0.02, 0.13);
  for (let x = x0 + 5; x < x1; x += 11) {
    box('marking', x, top + 0.067, z + 2.45, 4.6, 0.02, 0.15);
    box('marking', x, top + 0.067, z - 2.45, 4.6, 0.02, 0.15);
  }

  // piers, crossheads and footings
  for (let x = x0 + 10; x < x1 - 8; x += 19) {
    cyl('trim', x, (top - 0.8) / 2, z, 0.95, 1.25, top - 0.8, 12);
    box('trim', x, top - 1.05, z, 1.9, 0.65, half * 2 - 1.4);
    cyl('trim', x, 0.45, z, 1.65, 1.9, 0.9, 12);
  }

  // expansion joints
  for (let x = x0 + 19; x < x1; x += 38) {
    box('darkMetal', x, top + 0.065, z + 2.45, 0.32, 0.02, 4.5);
    box('darkMetal', x, top + 0.065, z - 2.45, 0.32, 0.02, 4.5);
  }

  // highway lamps (taller poles, alternating sides)
  let i = 0;
  for (let x = x0 + 14; x < x1; x += 27) {
    const side = i % 2 === 0 ? 1 : -1;
    kit.lamps.push({
      x,
      y: top,
      z: z + side * (half - 0.55),
      yaw: side > 0 ? Math.PI / 2 : -Math.PI / 2,
      scale: 1,
      kind: 'highway',
    });
    i++;
  }
}

/* -------------------------------------------------------------------------- */
/*  Bridge to Coral Isle                                                      */
/* -------------------------------------------------------------------------- */

export function buildBridge(kit: CityKit): void {
  const { box, cyl } = kit;
  const z = BRIDGE.z;
  const top = BRIDGE.top;
  const half = BRIDGE.half;
  const groundY = LEVELS.road;
  const x0 = BRIDGE.x0;
  const xr1 = BRIDGE.rampUp;
  const xr2 = BRIDGE.rampDown;
  const x1 = BRIDGE.x1;

  const ramp = (xa: number, ya: number, xb: number, yb: number) => {
    const len = Math.hypot(xb - xa, yb - ya);
    const ang = Math.atan2(yb - ya, xb - xa);
    const cx = (xa + xb) / 2;
    const cy = (ya + yb) / 2 - 0.18;
    box('asphalt', cx, cy, z, len + 0.3, 0.36, half * 2, { rz: ang });
    box('trim', cx, cy - 0.3, z + half - 0.22, len + 0.2, 0.42, 0.44, { rz: ang });
    box('trim', cx, cy - 0.3, z - half + 0.22, len + 0.2, 0.42, 0.44, { rz: ang });
    box('trim', cx, cy + 0.56, z + half - 0.12, len + 0.2, 0.72, 0.22, { rz: ang });
    box('trim', cx, cy + 0.56, z - half + 0.12, len + 0.2, 0.72, 0.22, { rz: ang });
  };
  ramp(x0, groundY, xr1, top);
  ramp(xr2, top, x1, 0.64);

  // flat navigation span
  const flatCx = (xr1 + xr2) / 2;
  const flatLen = xr2 - xr1;
  box('asphalt', flatCx, top - 0.18, z, flatLen, 0.36, half * 2);
  box('trim', flatCx, top - 0.5, z, flatLen, 0.36, half * 2 + 0.3);
  box('trim', flatCx, top + 0.48, z + half - 0.12, flatLen, 0.8, 0.24);
  box('trim', flatCx, top + 0.48, z - half + 0.12, flatLen, 0.8, 0.24);

  // balustrade posts
  for (let x = xr1 + 1.2; x < xr2; x += 2.3) {
    box('trim', x, top + 0.56, z + half - 0.12, 0.24, 1.12, 0.3);
    box('trim', x, top + 0.56, z - half + 0.12, 0.24, 1.12, 0.3);
  }
  // lane dashes
  for (let x = xr1 + 1.5; x < xr2 - 1; x += 3.0) {
    box('marking', x, top + 0.02, z, 1.5, 0.02, 0.14);
  }
  // piers in the channel
  for (const px of [xr1 + 2.0, flatCx, xr2 - 2.0]) {
    cyl('trim', px, (top - 0.6) / 2, z, 0.55, 0.72, top - 0.6, 10);
    box('trim', px, top - 0.72, z, 1.3, 0.32, half * 2 - 1.0);
  }
  // bridge lamps (two pairs)
  for (const lx of [xr1 + 1.2, xr2 - 1.2]) {
    kit.lamps.push({ x: lx, y: top + 0.1, z: z + half - 0.2, yaw: Math.PI / 2, scale: 0.78, kind: 'street' });
    kit.lamps.push({ x: lx, y: top + 0.1, z: z - half + 0.2, yaw: -Math.PI / 2, scale: 0.78, kind: 'street' });
  }
}

/* -------------------------------------------------------------------------- */
/*  Beach props: lifeguard towers + umbrellas                                 */
/* -------------------------------------------------------------------------- */

export function buildBeachProps(kit: CityKit): void {
  const towers: Array<{ z: number; tint: 'coral' | 'teal' }> = [
    { z: 36, tint: 'coral' },
    { z: -48, tint: 'teal' },
  ];
  for (const t of towers) {
    const x = shoreX(t.z) + 3.6;
    const z = t.z;
    const y = 0.34;
    for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]] as const) {
      kit.box('trim', x + dx, y + 0.9, z + dz, 0.22, 1.8, 0.22);
    }
    kit.box('trim', x, y + 1.86, z, 3.0, 0.22, 3.0);
    kit.box('stucco0', x, y + 2.68, z, 2.2, 1.5, 2.2);
    kit.cone4(t.tint, x, y + 3.42, z, 3.2, 1.15, 3.2);
    kit.box(t.tint, x, y + 2.74, z + 1.12, 1.0, 0.5, 0.08);
    kit.box('wood', x - 2.55, y + 0.86, z, 3.0, 0.14, 1.0, { rz: -0.5 });
  }

  const uColors = ['coral', 'teal', 'amber', 'trim'] as const;
  const zs = [58, 62, -20, -24, 78, -74];
  zs.forEach((z, i) => {
    const x = shoreX(z) + 5.2 + (i % 2 ? 0.8 : -0.4);
    kit.cyl('trim', x, 0.34 + 0.85, z, 0.06, 0.06, 1.7, 6);
    kit.cyl(uColors[i % uColors.length], x, 0.34 + 1.78, z, 0.05, 1.25, 0.5, 10);
    // towel
    kit.box(uColors[(i + 2) % uColors.length], x + 1.2, 0.36, z + 0.6, 0.8, 0.04, 1.7, { ry: i * 0.4 });
  });
}

/* -------------------------------------------------------------------------- */
/*  Marina piers + boats                                                      */
/* -------------------------------------------------------------------------- */

function addBoat(kit: CityKit, bx: number, bz: number, sail: boolean, yawSeed: number): void {
  const yaw = (yawSeed - 3) * 0.04;
  // hull
  kit.box('boatWhite', bx, 0.3, bz, 1.3, 0.55, 3.0, { ry: yaw });
  kit.box('boatNavy', bx, 0.47, bz, 1.36, 0.2, 3.06, { ry: yaw });
  // bow wedge
  kit.box('boatWhite', bx, 0.34, bz - 1.6, 0.8, 0.4, 0.7, { ry: yaw });
  // cabin
  kit.box('boatWhite', bx, 0.78, bz + 0.25, 0.92, 0.5, 1.1, { ry: yaw });
  kit.box('darkMetal', bx, 0.82, bz - 0.32, 0.78, 0.26, 0.12, { ry: yaw });
  if (sail) {
    kit.cyl('trim', bx, 2.4, bz - 0.15, 0.045, 0.06, 3.7, 6);
    kit.box('boatWhite', bx + 0.16, 2.75, bz - 0.15, 0.06, 2.6, 1.3, { ry: yaw });
  } else {
    kit.box('darkMetal', bx, 0.86, bz + 0.95, 0.5, 0.5, 0.3, { ry: yaw });
  }
}

export function buildMarina(kit: CityKit): void {
  const piers = [0, 9, 18];
  for (const pz of piers) {
    // pier deck
    kit.box('wood', -92.5, 0.5, pz, 17, 0.18, 1.9);
    // posts
    for (let x = -85; x >= -100.5; x -= 3.3) {
      kit.cyl('wood', x, 0.3, pz + 0.85, 0.14, 0.14, 1.5, 6);
      kit.cyl('wood', x, 0.3, pz - 0.85, 0.14, 0.14, 1.5, 6);
    }
    // end platform
    kit.box('wood', -101.2, 0.52, pz, 1.2, 0.2, 3.4);
    // moored boats on both sides
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        if (kit.rng() < 0.26) continue;
        const bx = -87.2 - i * 3.3;
        const bz = pz + side * 2.85;
        addBoat(kit, bx, bz, kit.rng() < 0.42, kit.rng() * 6);
      }
    }
  }
  // larger yacht moored at the end of the middle pier
  const yx = -105.5;
  const yz = 9;
  kit.box('boatWhite', yx, 0.42, yz, 2.7, 0.85, 6.2);
  kit.box('boatNavy', yx, 0.62, yz, 2.78, 0.24, 6.26);
  kit.box('boatWhite', yx, 1.22, yz + 0.5, 2.1, 0.75, 3.6);
  kit.box('darkMetal', yx, 1.26, yz - 0.9, 1.8, 0.4, 0.2);
  kit.box('boatWhite', yx, 1.78, yz + 0.7, 1.5, 0.45, 2.2);
  kit.cyl('trim', yx, 2.9, yz + 0.9, 0.07, 0.1, 2.4, 6);
}

/* -------------------------------------------------------------------------- */
/*  Street lamps along the road grid                                          */
/* -------------------------------------------------------------------------- */

export function addStreetLamps(kit: CityKit): void {
  const y = LEVELS.block + 0.02;

  AVENUES_Z.forEach((az, ai) => {
    let side = ai % 2 === 0 ? -1 : 1;
    for (let x = -66; x <= 58; x += 15.5) {
      if (STREETS_X.some((sx) => Math.abs(x - sx) < 5.4)) continue;
      kit.lamps.push({
        x,
        y,
        z: az + side * (AVENUE_HALF + 0.72),
        yaw: side < 0 ? -Math.PI / 2 : Math.PI / 2,
        scale: 0.95,
        kind: 'street',
      });
      side = -side;
    }
  });

  STREETS_X.forEach((sx, si) => {
    let side = si % 2 === 0 ? -1 : 1;
    for (let z = -86; z <= 64; z += 15.5) {
      if (AVENUES_Z.some((az) => Math.abs(z - az) < 5.6)) continue;
      kit.lamps.push({
        x: sx + side * (STREET_HALF + 0.72),
        y,
        z,
        yaw: side < 0 ? 0 : Math.PI,
        scale: 0.95,
        kind: 'street',
      });
      side = -side;
    }
  });

  // east promenade
  for (let z = -84; z <= 88; z += 19) {
    if (Math.abs(z - BRIDGE.z) > 6.2) {
      kit.lamps.push({ x: 70.6, y, z, yaw: Math.PI, scale: 0.95, kind: 'street' });
    }
  }
  // west boardwalk
  for (let z = -86; z <= 86; z += 21.5) {
    kit.lamps.push({ x: -77.6, y, z, yaw: 0, scale: 0.95, kind: 'street' });
  }
  // south promenade under the highway
  for (let x = -66; x <= 62; x += 21) {
    kit.lamps.push({ x, y: 0.42, z: 78.3, yaw: -Math.PI / 2, scale: 0.95, kind: 'street' });
  }
}
