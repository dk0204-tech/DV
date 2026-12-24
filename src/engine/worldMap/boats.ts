import * as THREE from 'three';
import { Bucket, matrixAt, type CityKit } from './kit';

interface BoatRoute {
  kind: 'cruiser' | 'sail';
  speed: number;
  phase: number;
  offset: number;
  points: Array<[number, number]>;
}

interface BoatRuntime {
  group: THREE.Group;
  mesh: THREE.Group;
  wake: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  length: number;
  speed: number;
  phase: number;
  u: number;
}

/** Soft V-wake texture: opaque near the stern, fading astern. */
function wakeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 32);
    // Soft edge falloff across the wake width.
    const edge = ctx.createLinearGradient(0, 0, 0, 32);
    edge.addColorStop(0, 'rgba(0,0,0,1)');
    edge.addColorStop(0.25, 'rgba(0,0,0,0)');
    edge.addColorStop(0.75, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 128, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBoatGeometries(sail: boolean): { white: THREE.BufferGeometry; navy: THREE.BufferGeometry; dark: THREE.BufferGeometry } {
  const white = new Bucket();
  const navy = new Bucket();
  const dark = new Bucket();

  // Forward is +x; origin sits at the waterline.
  white.add(new THREE.BoxGeometry(3.6, 0.5, 1.3), matrixAt(0, 0.28, 0), 2, 2);
  white.add(new THREE.BoxGeometry(0.9, 0.42, 0.9), matrixAt(2.0, 0.3, 0), 2, 2);
  white.add(new THREE.BoxGeometry(0.55, 0.34, 0.55), matrixAt(2.42, 0.3, 0, 0, Math.PI / 4, 0), 2, 2);
  white.add(new THREE.BoxGeometry(1.25, 0.5, 1.0), matrixAt(-0.35, 0.78, 0), 2, 2);
  white.add(new THREE.BoxGeometry(0.8, 0.35, 0.86), matrixAt(-0.5, 1.2, 0), 2, 2);

  navy.add(new THREE.BoxGeometry(3.64, 0.16, 1.36), matrixAt(0, 0.47, 0), 2, 2);
  navy.add(new THREE.BoxGeometry(0.94, 0.12, 0.96), matrixAt(2.0, 0.47, 0), 2, 2);

  dark.add(new THREE.BoxGeometry(0.1, 0.2, 0.86), matrixAt(0.33, 0.9, 0), 2, 2);
  dark.add(new THREE.BoxGeometry(0.8, 0.14, 1.02), matrixAt(-0.42, 0.92, 0), 2, 2);
  dark.add(new THREE.BoxGeometry(0.3, 0.34, 0.34), matrixAt(-1.5, 0.72, 0), 2, 2);

  if (sail) {
    white.add(new THREE.CylinderGeometry(0.04, 0.06, 3.7, 6), matrixAt(-0.15, 2.2, 0), 2, 2);
    white.add(new THREE.BoxGeometry(0.06, 2.7, 1.2), matrixAt(0.06, 2.95, 0), 2, 2);
    dark.add(new THREE.BoxGeometry(1.7, 0.06, 0.06), matrixAt(0.46, 4.25, 0), 2, 2);
  }

  return { white: white.build()!, navy: navy.build()!, dark: dark.build()! };
}

/** Adds moving boats on open-water routes with bobbing and a soft wake. */
export function buildBoats(kit: CityKit): (dt: number, motion: boolean) => void {
  const group = new THREE.Group();
  group.name = 'boats';
  kit.root.add(group);

  const wakeTex = wakeTexture();
  const wakeMat = new THREE.MeshBasicMaterial({
    map: wakeTex,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wakeGeo = new THREE.PlaneGeometry(5.5, 1.5);
  wakeGeo.rotateX(-Math.PI / 2);

  const geo = {
    cruiser: buildBoatGeometries(false),
    sail: buildBoatGeometries(true),
  };

  const routes: BoatRoute[] = [
    {
      kind: 'cruiser',
      speed: 4.8,
      phase: 0.4,
      offset: 0.08,
      points: [
        [-116, -70], [-119, -28], [-110, 8], [-113, 48], [-124, 78], [-136, 36], [-132, -22], [-123, -74],
      ],
    },
    {
      kind: 'cruiser',
      speed: 5.8,
      phase: 2.1,
      offset: 0.42,
      points: [
        [20, 116], [62, 122], [112, 118], [152, 124], [172, 114], [150, 108], [96, 116], [46, 112],
      ],
    },
    {
      kind: 'sail',
      speed: 3.3,
      phase: 4.2,
      offset: 0.63,
      points: [
        [-126, -110], [-82, -120], [-14, -123], [58, -117], [118, -110], [58, -130], [-18, -133], [-92, -123],
      ],
    },
  ];

  const boats: BoatRuntime[] = routes.map((route) => {
    const curve = new THREE.CatmullRomCurve3(
      route.points.map(([x, z]) => new THREE.Vector3(x, 0.1, z)),
      true,
      'centripetal',
    );
    const g = geo[route.kind];
    const mesh = new THREE.Group();
    mesh.name = `boat-${route.kind}`;
    mesh.rotation.order = 'YXZ';
    const whiteMat = kit.materials.boatWhite as THREE.Material;
    const navyMat = kit.materials.boatNavy as THREE.Material;
    const darkMat = kit.materials.darkMetal as THREE.Material;
    const mWhite = new THREE.Mesh(g.white, whiteMat);
    const mNavy = new THREE.Mesh(g.navy, navyMat);
    const mDark = new THREE.Mesh(g.dark, darkMat);
    for (const m of [mWhite, mNavy, mDark]) {
      m.castShadow = kit.quality.shadows;
      m.frustumCulled = false;
      mesh.add(m);
    }
    const wake = new THREE.Mesh(wakeGeo, wakeMat);
    wake.position.set(-4.5, 0.025, 0);
    wake.renderOrder = 1;
    wake.frustumCulled = false;
    mesh.add(wake);
    group.add(mesh);
    return {
      group,
      mesh,
      wake,
      curve,
      length: curve.getLength(),
      speed: route.speed,
      phase: route.phase,
      u: route.offset,
    };
  });

  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  let clock = 0;

  const update = (dt: number, motion: boolean) => {
    const step = motion ? Math.min(Math.max(dt, 0), 0.05) : 0;
    clock += step;
    for (const b of boats) {
      if (step > 0) b.u = (b.u + (b.speed * step) / b.length) % 1;
      b.curve.getPointAt(b.u, point);
      b.curve.getTangentAt(b.u, tangent);
      const yaw = Math.atan2(-tangent.z, tangent.x);
      const bob = Math.sin(clock * 1.5 + b.phase) * 0.06 + Math.sin(clock * 2.3 + b.phase * 1.7) * 0.025;
      b.mesh.position.set(point.x, 0.02 + bob, point.z);
      b.mesh.rotation.y = yaw;
      b.mesh.rotation.x = Math.sin(clock * 1.1 + b.phase) * 0.028;
      b.mesh.rotation.z = Math.sin(clock * 0.9 + b.phase * 1.3) * 0.014;
    }
  };
  update(0, false);
  return update;
}
