import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type WorldTier = 'high' | 'mid' | 'low';

export interface AnchorPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface CityWorldOptions {
  tier: WorldTier;
  /** Called every frame with screen-space positions of the four destinations. */
  onAnchors?: (anchors: Record<string, AnchorPoint>) => void;
  /** Called when the focused destination changes (null = back to the journey). */
  onFocusChange?: (id: string | null) => void;
}

export interface CityWorld {
  setScroll(p: number): void;
  setPointer(x: number, y: number): void;
  focus(id: string): void;
  clearFocus(): void;
  dispose(): void;
}

/* -------------------------------------------------------------------------- */
/*  Destination landmarks (match the ids in src/data/events.ts)               */
/* -------------------------------------------------------------------------- */
interface DestSpec {
  id: string;
  z: number;
  w: number;
  d: number;
  h: number;
  base: string;
  accent: string;
  sign: string;
}

const DESTINATIONS: DestSpec[] = [
  { id: 'workshops', z: 40, w: 22, d: 18, h: 21, base: '#f3d3bd', accent: '#ffb347', sign: 'GARAGE' },
  { id: 'speakers', z: -10, w: 20, d: 17, h: 26, base: '#efbdb2', accent: '#ff6a55', sign: 'SKYLINE' },
  { id: 'hackathons', z: -56, w: 22, d: 19, h: 24, base: '#bcdcd6', accent: '#3fd0c9', sign: 'CORAL ISLE' },
  { id: 'internships', z: -102, w: 20, d: 17, h: 23, base: '#f0d8b2', accent: '#f6c36a', sign: 'PALMS' },
];

const FRONT_X = -16;
const DEST_IDS = new Set(DESTINATIONS.map((d) => d.id));

/* -------------------------------------------------------------------------- */
/*  Quality tiers                                                             */
/* -------------------------------------------------------------------------- */
const QUALITY: Record<
  WorldTier,
  { dpr: number; aa: boolean; shadow: number; waterSeg: number; palms: number; cars: number; hwCars: number }
> = {
  high: { dpr: 1.5, aa: true, shadow: 2048, waterSeg: 90, palms: 44, cars: 7, hwCars: 8 },
  mid: { dpr: 1.25, aa: true, shadow: 1024, waterSeg: 60, palms: 30, cars: 5, hwCars: 6 },
  low: { dpr: 1.0, aa: false, shadow: 0, waterSeg: 32, palms: 16, cars: 4, hwCars: 4 },
};

/* -------------------------------------------------------------------------- */
/*  Small helpers                                                             */
/* -------------------------------------------------------------------------- */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mod = (n: number, m: number) => ((n % m) + m) % m;
const nonIndexed = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

/* -------------------------------------------------------------------------- */
/*  Camera script                                                             */
/* -------------------------------------------------------------------------- */
interface CamKey {
  p: number;
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}
const CAM_KEYS: CamKey[] = (
  [
    { p: 0.0, pos: [60, 27, 114], look: [-8, 15, -46], fov: 41 },
    { p: 0.16, pos: [44, 22, 70], look: [-18, 13, -34], fov: 43 },
    { p: 0.36, pos: [12, 29, 28], look: [-34, 17, -160], fov: 44 },
    { p: 0.55, pos: [-1.5, 6.2, 6], look: [-3, 6.5, -92], fov: 50 },
    { p: 0.73, pos: [7.5, 7.5, -54], look: [-18, 8, -98], fov: 46 },
    { p: 1.0, pos: [24, 30, -138], look: [-18, 12, -238], fov: 46 },
  ] as const
).map((k) => ({
  p: k.p,
  pos: new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2]),
  look: new THREE.Vector3(k.look[0], k.look[1], k.look[2]),
  fov: k.fov,
}));

function sampleCamera(p: number, outPos: THREE.Vector3, outLook: THREE.Vector3): number {
  let i = 0;
  while (i < CAM_KEYS.length - 2 && p > CAM_KEYS[i + 1].p) i++;
  const a = CAM_KEYS[i];
  const b = CAM_KEYS[i + 1];
  const raw = clamp01((p - a.p) / (b.p - a.p));
  const t = raw * raw * (3 - 2 * raw);
  outPos.copy(a.pos).lerp(b.pos, t);
  outLook.copy(a.look).lerp(b.look, t);
  return a.fov + (b.fov - a.fov) * t;
}

/* -------------------------------------------------------------------------- */
/*  Time-of-day palette                                                       */
/* -------------------------------------------------------------------------- */
interface Palette {
  top: string;
  horizon: string;
  bottom: string;
  sun: string;
  cloud: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  waterDeep: string;
  waterShallow: string;
  hemiSky: string;
  hemiGround: string;
  hemiInt: number;
  sunInt: number;
  sunColor: string;
  exposure: number;
  night: number;
  sunDir: [number, number, number];
}
/** Four lighting moods: golden sunset, Vice City pink dusk, neon night, restrained data night. */
const PALETTES: Palette[] = [
  {
    top: '#2a4b78', horizon: '#ffb36b', bottom: '#ff8a5c', sun: '#ffe3a3', cloud: '#ffc09a', fog: '#f0ac86',
    fogNear: 110, fogFar: 640, waterDeep: '#145a80', waterShallow: '#3cb0b4', hemiSky: '#ffd6b0', hemiGround: '#4a3340',
    hemiInt: 1.0, sunInt: 3.5, sunColor: '#ffd9b0', exposure: 1.15, night: 0, sunDir: [1, 0.12, -0.25],
  },
  {
    top: '#3c2a6e', horizon: '#ff7f8e', bottom: '#ff8a5c', sun: '#ffd08a', cloud: '#ff9ab0', fog: '#e88a92',
    fogNear: 95, fogFar: 560, waterDeep: '#1b3a6a', waterShallow: '#3a7a9a', hemiSky: '#ffa6b8', hemiGround: '#3a2438',
    hemiInt: 0.85, sunInt: 2.3, sunColor: '#ffb08a', exposure: 1.1, night: 0.38, sunDir: [0.85, 0.06, -0.5],
  },
  {
    top: '#050a1c', horizon: '#5a2a6a', bottom: '#12122a', sun: '#ff7ab8', cloud: '#3a2a5a', fog: '#141a36',
    fogNear: 75, fogFar: 460, waterDeep: '#061226', waterShallow: '#123a56', hemiSky: '#5f6cc0', hemiGround: '#1a1424',
    hemiInt: 0.62, sunInt: 0.75, sunColor: '#b8a8ff', exposure: 1.22, night: 0.85, sunDir: [0.3, 0.32, -1],
  },
  {
    top: '#050814', horizon: '#1c2440', bottom: '#0e1226', sun: '#9db2e2', cloud: '#202844', fog: '#0d1428',
    fogNear: 70, fogFar: 420, waterDeep: '#050d1f', waterShallow: '#0f2438', hemiSky: '#3d4c86', hemiGround: '#100f1a',
    hemiInt: 0.45, sunInt: 0.5, sunColor: '#9fb4e0', exposure: 1.12, night: 1, sunDir: [0.25, 0.36, -1],
  },
];

/* -------------------------------------------------------------------------- */
/*  Shaders                                                                   */
/* -------------------------------------------------------------------------- */
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uTop, uHorizon, uBottom, uSunColor, uCloud, uSunDir;
uniform float uNight, uTime;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 1.0));
  col = mix(col, uBottom, smoothstep(0.0, -0.18, h));
  vec3 sd = normalize(uSunDir);
  float sdot = max(dot(d, sd), 0.0);
  float az = max(dot(normalize(vec3(d.x, 0.0001, d.z)), normalize(vec3(sd.x, 0.0001, sd.z))), 0.0);
  col += uSunColor * pow(az, 4.0) * smoothstep(0.5, 0.0, abs(h)) * 0.28;
  if (h > 0.0) {
    vec2 cuv = d.xz / (h + 0.25) * 1.1 + vec2(uTime * 0.008, 0.0);
    float c = fbm(cuv * 1.4);
    float dens = smoothstep(0.52, 0.86, c);
    vec3 cc = mix(uCloud * 0.45, uSunColor * 1.15, clamp(pow(sdot, 3.0) * 0.7 + pow(az, 3.0) * 0.3, 0.0, 1.0));
    col = mix(col, cc, dens * smoothstep(0.0, 0.12, h) * 0.85);
  }
  float disc = smoothstep(0.9992, 0.99964, sdot);
  col += uSunColor * (disc * 4.0 + pow(sdot, 90.0) * 0.8 + pow(sdot, 12.0) * 0.25) * (1.0 - uNight * 0.75);
  if (uNight > 0.02 && h > 0.0) {
    vec2 suv = d.xz / (h + 0.4) * 60.0;
    vec2 sid = floor(suv); vec2 sf = fract(suv) - 0.5;
    float rnd = hash(sid);
    float star = step(0.986, rnd) * smoothstep(0.28, 0.0, length(sf));
    col += vec3(0.9, 0.92, 1.0) * star * uNight * (0.6 + 0.4 * sin(uTime * 2.0 + rnd * 40.0)) * smoothstep(0.05, 0.35, h);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const WATER_VERT = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
float wave(vec2 p, float t) {
  return sin(p.x * 0.09 + t * 0.9) * 0.28 + sin(p.y * 0.13 - t * 0.7) * 0.22 + sin((p.x + p.y) * 0.21 + t * 1.4) * 0.12;
}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y += wave(wp.xz, uTime) * smoothstep(900.0, 120.0, distance(wp.xz, cameraPosition.xz));
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const WATER_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uDeep, uShallow, uSkyTop, uSkyHorizon, uSunColor, uFogColor, uSunDir;
uniform float uTime, uNight, uFogNear, uFogFar;
varying vec3 vWorld;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float waveH(vec2 p, float t) {
  float h = sin(p.x * 0.09 + t * 0.9) * 0.28 + sin(p.y * 0.13 - t * 0.7) * 0.22 + sin((p.x + p.y) * 0.21 + t * 1.4) * 0.12;
  h += noise(p * 0.35 + vec2(t * 0.08, -t * 0.05)) * 0.16;
  return h;
}
void main() {
  vec2 xz = vWorld.xz;
  float e = 0.45;
  float h0 = waveH(xz, uTime);
  float hx = waveH(xz + vec2(e, 0.0), uTime);
  float hz = waveH(xz + vec2(0.0, e), uTime);
  vec3 n = normalize(vec3(-(hx - h0) / e * 0.85, 1.0, -(hz - h0) / e * 0.85));
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.02;
  vec3 sky = mix(uSkyHorizon, uSkyTop, pow(clamp(r.y, 0.0, 1.0), 0.5));
  float shore = smoothstep(48.0, 24.0, vWorld.x);
  vec3 body = mix(uDeep, uShallow, shore * 0.8 + 0.15 * noise(xz * 0.12 + uTime * 0.05));
  vec3 col = mix(body, sky, clamp(fres * 0.82, 0.0, 1.0));
  vec3 sd = normalize(uSunDir);
  vec3 hv = normalize(v + sd);
  float nh = max(dot(n, hv), 0.0);
  col += uSunColor * (pow(nh, 220.0) * 5.0 + pow(nh, 40.0) * 0.35) * (1.0 - uNight * 0.65);
  float foamBand = sin(vWorld.x * 0.42 - uTime * 0.9 + noise(xz * 0.2) * 4.0) * 0.5 + 0.5;
  float foam = smoothstep(0.75, 1.0, foamBand) * smoothstep(42.0, 28.0, vWorld.x) * smoothstep(20.0, 28.0, vWorld.x);
  col = mix(col, vec3(0.95, 0.9, 0.85), clamp(foam, 0.0, 1.0) * 0.55);
  col += vec3(1.0, 0.62, 0.42) * smoothstep(90.0, 26.0, vWorld.x) * smoothstep(12.0, 26.0, vWorld.x) * uNight * 0.16 * (0.4 + 0.6 * noise(xz * 0.5 + uTime * 0.2));
  float dist = distance(cameraPosition, vWorld);
  float fog = clamp((dist - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  col = mix(col, uFogColor, fog * fog);
  gl_FragColor = vec4(col, 1.0);
}`;

/* -------------------------------------------------------------------------- */
/*  World                                                                     */
/* -------------------------------------------------------------------------- */
export function createCityWorld(canvas: HTMLCanvasElement, opts: CityWorldOptions): CityWorld {
  const cfg = QUALITY[opts.tier];
  const rng = mulberry32(20261121);
  const maxAniso = 4;

  /* ---------------- Renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: cfg.aa,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x0a0d18, 1);
  if (cfg.shadow > 0) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  const aniso = Math.min(maxAniso, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xeba07e, 95, 520);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.15, 2400);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  /* ---------------- Textures ---------------- */
  const texFromCanvas = (c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return track(t);
  };

  const makeFacadeTextures = (base: string, accent: string, litProb: number, cols = 6, rows = 8) => {
    const S = 512;
    const cw = S / cols;
    const ch = S / rows;
    const windows: Array<[number, number, number, number]> = [];
    const mapC = document.createElement('canvas');
    mapC.width = S;
    mapC.height = S;
    const ctx = mapC.getContext('2d')!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    // stucco speckle
    for (let i = 0; i < 900; i++) {
      const a = rng() * 0.05;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(50,25,25,${a})`;
      ctx.fillRect(rng() * S, rng() * S, 2 + rng() * 6, 2 + rng() * 4);
    }
    for (let r = 0; r < rows; r++) {
      const y = r * ch;
      ctx.fillStyle = 'rgba(60,35,30,0.12)';
      ctx.fillRect(0, y + ch - 4, S, 3);
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(x, y, 3, ch);
        ctx.globalAlpha = 1;
        const wx = x + cw * 0.2;
        const wy = y + ch * 0.2;
        const ww = cw * 0.6;
        const wh = ch * 0.52;
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, '#3a5068');
        g.addColorStop(0.55, '#1e2d3d');
        g.addColorStop(1, '#111b26');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(wx - 3, wy + wh, ww + 6, 3);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        windows.push([wx, wy, ww, wh]);
      }
    }
    const emC = document.createElement('canvas');
    emC.width = S;
    emC.height = S;
    const ectx = emC.getContext('2d')!;
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, S, S);
    windows.forEach(([wx, wy, ww, wh], idx) => {
      if (rng() > litProb) return;
      ectx.fillStyle = ['#ffd08a', '#ffc070', '#ffe2b0', '#ffb86a'][idx % 4];
      ectx.globalAlpha = 0.55 + rng() * 0.45;
      ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      ectx.globalAlpha = 0.25;
      ectx.fillStyle = '#3a2818';
      if (idx % 3 === 0) ectx.fillRect(wx + 2, wy + 2, (ww - 4) * 0.45, wh - 4);
      ectx.globalAlpha = 1;
    });
    return { map: texFromCanvas(mapC), emissive: texFromCanvas(emC) };
  };

  const makeGlassTextures = (litProb: number) => {
    const S = 512;
    const cols = 8;
    const rows = 12;
    const cw = S / cols;
    const ch = S / rows;
    const mapC = document.createElement('canvas');
    mapC.width = S;
    mapC.height = S;
    const ctx = mapC.getContext('2d')!;
    ctx.fillStyle = '#2b4d6b';
    ctx.fillRect(0, 0, S, S);
    const emC = document.createElement('canvas');
    emC.width = S;
    emC.height = S;
    const ectx = emC.getContext('2d')!;
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, S, S);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * ch;
        const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
        const tone = 52 + Math.floor(rng() * 38);
        g.addColorStop(0, `rgb(${tone + 24},${tone + 54},${tone + 84})`);
        g.addColorStop(1, `rgb(${tone},${tone + 22},${tone + 46})`);
        ctx.fillStyle = g;
        ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
        ctx.fillStyle = '#16304a';
        ctx.fillRect(x, y, cw, 3);
        ctx.fillRect(x, y, 3, ch);
        if (rng() < litProb) {
          ectx.fillStyle = rng() > 0.4 ? '#ffd9a0' : '#ffe9c8';
          ectx.globalAlpha = 0.35 + rng() * 0.55;
          ectx.fillRect(x + 3, y + 4, cw - 6, ch - 7);
          ectx.globalAlpha = 1;
        }
      }
    }
    return { map: texFromCanvas(mapC), emissive: texFromCanvas(emC) };
  };

  const makeRoadTextures = () => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2b2a2d';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 7000; i++) {
      const a = 0.03 + rng() * 0.05;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.5})`;
      ctx.fillRect(rng() * S, rng() * S, 1 + rng() * 2, 1 + rng() * 2);
    }
    // tyre wear bands
    [0.12, 0.37, 0.62, 0.87].forEach((u) => {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(S * (u - 0.045), 0, S * 0.09, S);
    });
    // subtle cracks
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      let x = rng() * S;
      let y = rng() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) {
        x += (rng() - 0.5) * 60;
        y += 30 + rng() * 60;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // centre double yellow
    ctx.fillStyle = '#d9b04a';
    ctx.fillRect(S * 0.492, 0, S * 0.006, S);
    ctx.fillRect(S * 0.502, 0, S * 0.006, S);
    // dashed white lanes at +-4m (x 0.25 / 0.75)
    ctx.fillStyle = '#e8e2d4';
    [0.25, 0.75].forEach((u) => {
      ctx.fillRect(S * (u - 0.004), 0, S * 0.008, S * 0.2);
      ctx.fillRect(S * (u - 0.004), S * 0.55, S * 0.008, S * 0.2);
    });
    // solid edge lines
    ctx.fillRect(S * 0.028, 0, S * 0.008, S);
    ctx.fillRect(S * 0.964, 0, S * 0.008, S);
    return texFromCanvas(c, 1, 1, true);
  };

  const makePaverTexture = () => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#b5a48f';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `rgba(${rng() > 0.5 ? 255 : 40},${rng() > 0.5 ? 255 : 30},${rng() > 0.5 ? 255 : 30},${0.03 + rng() * 0.04})`;
      ctx.fillRect(rng() * S, rng() * S, 2 + rng() * 5, 2 + rng() * 5);
    }
    ctx.strokeStyle = 'rgba(60,45,38,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= S; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, S);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(S, i);
      ctx.stroke();
    }
    return texFromCanvas(c, 1, 1, true);
  };

  const makeSandTexture = () => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#d4b48c';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,240,210,0.08)' : 'rgba(120,80,50,0.08)';
      ctx.fillRect(rng() * S, rng() * S, 1 + rng() * 3, 1 + rng() * 2);
    }
    return texFromCanvas(c, 1, 1, true);
  };

  const makeSignTexture = (text: string, color: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = '400 74px Anton, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#fff6ea';
    ctx.fillText(text, 256, 68);
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return track(t);
  };

  /* ---------------- Materials ---------------- */
  const litMaterials: Array<{ mat: THREE.MeshStandardMaterial; max: number }> = [];
  const neonMaterials: Array<{ mat: THREE.MeshBasicMaterial; day: number; night: number }> = [];
  const glowMaterials: Array<{ mat: THREE.MeshBasicMaterial; day: number; night: number }> = [];
  const accentMaterials: Array<{ mat: THREE.MeshStandardMaterial; max: number }> = [];

  const FACADE_STYLES: Array<[number, number]> = [[6, 8], [5, 7], [7, 9], [4, 6], [8, 6]];
  const facadeMaterials = new Map<string, { mat: THREE.MeshStandardMaterial; cols: number; rows: number }>();
  const getFacade = (base: string, accent: string, litProb = 0.34, style = 0) => {
    const [cols, rows] = FACADE_STYLES[style % FACADE_STYLES.length];
    const key = `${base}|${accent}|${litProb}|${cols}x${rows}`;
    const found = facadeMaterials.get(key);
    if (found) return found;
    const { map, emissive } = makeFacadeTextures(base, accent, litProb, cols, rows);
    const mat = track(
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: emissive,
        emissive: new THREE.Color('#ffd9a8'),
        emissiveIntensity: 0,
        roughness: 0.86,
        metalness: 0.02,
      }),
    );
    litMaterials.push({ mat, max: 1.7 });
    const entry = { mat, cols, rows };
    facadeMaterials.set(key, entry);
    return entry;
  };

  const glassCache = new Map<number, { mat: THREE.MeshStandardMaterial; cols: number; rows: number }>();
  const getGlass = (litProb = 0.42) => {
    const found = glassCache.get(litProb);
    if (found) return found;
    const { map, emissive } = makeGlassTextures(litProb);
    const mat = track(
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: emissive,
        emissive: new THREE.Color('#ffe1b4'),
        emissiveIntensity: 0,
        roughness: 0.3,
        metalness: 0.12,
      }),
    );
    litMaterials.push({ mat, max: 1.4 });
    const entry = { mat, cols: 8, rows: 12 };
    glassCache.set(litProb, entry);
    return entry;
  };

  const concreteMat = track(new THREE.MeshStandardMaterial({ color: '#6c625c', roughness: 0.95 }));
  const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: '#2e2a2b', roughness: 0.55, metalness: 0.6 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: '#4a4240', roughness: 0.95 }));
  const awnMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getAwningMat = (accent: string) => {
    const found = awnMatCache.get(accent);
    if (found) return found;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: new THREE.Color(accent),
        emissiveIntensity: 0.05,
        roughness: 0.65,
      }),
    );
    accentMaterials.push({ mat, max: 0.9 });
    awnMatCache.set(accent, mat);
    return mat;
  };

  /* ---------------- Geometry helpers ---------------- */
  const scaleBoxUV = (geo: THREE.BufferGeometry, w: number, h: number, d: number, cols: number, rows: number) => {
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const repU = w / (cols * 3.0);
    const repD = d / (cols * 3.0);
    const repV = h / (rows * 3.2);
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const face = Math.floor(i / 4);
      if (face === 0 || face === 1) uv.setXY(i, u * repD, v * repV);
      else if (face === 2 || face === 3) uv.setXY(i, 0.01, 0.01);
      else uv.setXY(i, u * repU, v * repV);
    }
    uv.needsUpdate = true;
  };

  const mergeTiers = (tiers: Array<{ w: number; h: number; d: number; y: number; z?: number; x?: number }>, cols: number, rows: number) => {
    const geos = tiers.map((t) => {
      const g = new THREE.BoxGeometry(t.w, t.h, t.d);
      scaleBoxUV(g, t.w, t.h, t.d, cols, rows);
      g.translate(t.x ?? 0, t.y + t.h / 2, t.z ?? 0);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return track(merged as THREE.BufferGeometry);
  };

  const addSign = (text: string, color: string, x: number, y: number, z: number, w: number, verticalToRoad: boolean) => {
    const tex = makeSignTexture(text, color);
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        toneMapped: false,
        side: THREE.DoubleSide,
        depthWrite: false,
        opacity: 0.35,
      }),
    );
    neonMaterials.push({ mat, day: 0.32, night: 1 });
    const plane = new THREE.Mesh(track(new THREE.PlaneGeometry(w, w / 4)), mat);
    if (verticalToRoad) {
      plane.position.set(x, y, z);
    } else {
      plane.rotation.y = Math.PI / 2;
      plane.position.set(x, y, z);
    }
    scene.add(plane);
  };

  /* ---------------- Sky ---------------- */
  const skyU = {
    uTop: { value: new THREE.Color('#3e2c72') },
    uHorizon: { value: new THREE.Color('#ff9055') },
    uBottom: { value: new THREE.Color('#ff7a5e') },
    uSunColor: { value: new THREE.Color('#ffd38c') },
    uCloud: { value: new THREE.Color('#ff9a86') },
    uSunDir: { value: new THREE.Vector3(1, 0.1, -0.22).normalize() },
    uNight: { value: 0 },
    uTime: { value: 0 },
  };
  const sky = new THREE.Mesh(
    track(new THREE.SphereGeometry(1500, 32, 18)),
    track(
      new THREE.ShaderMaterial({
        uniforms: skyU,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    ),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  /* ---------------- Water ---------------- */
  const waterU = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color('#123a52') },
    uShallow: { value: new THREE.Color('#2c8a8f') },
    uSkyTop: { value: new THREE.Color('#3e2c72') },
    uSkyHorizon: { value: new THREE.Color('#ff9055') },
    uSunColor: { value: new THREE.Color('#ffd38c') },
    uFogColor: { value: new THREE.Color('#e58a6b') },
    uSunDir: { value: new THREE.Vector3(0.42, 0.06, -1).normalize() },
    uNight: { value: 0 },
    uFogNear: { value: 70 },
    uFogFar: { value: 430 },
  };
  const waterGeo = track(new THREE.PlaneGeometry(1500, 1400, cfg.waterSeg, cfg.waterSeg));
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(
    waterGeo,
    track(
      new THREE.ShaderMaterial({
        uniforms: waterU,
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
      }),
    ),
  );
  water.position.set(780, -0.42, -150);
  scene.add(water);

  /* ---------------- Ground planes ---------------- */
  const roadTex = makeRoadTextures();
  roadTex.repeat.set(1, 460 / 16);
  const roadMat = track(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.42, metalness: 0.05 }));
  const road = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 460)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, -110);
  road.receiveShadow = true;
  scene.add(road);

  const paverTex = makePaverTexture();
  const makeSidewalk = (w: number, len: number, x: number, z: number, y: number) => {
    const t = track(paverTex.clone());
    t.needsUpdate = true;
    t.repeat.set(w / 2.4, len / 2.4);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    const m = track(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.18, len)), m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  makeSidewalk(6.5, 460, 11.25, -110, 0.1); // ocean-side promenade
  makeSidewalk(7.0, 460, -11.5, -110, 0.1); // building-side sidewalk

  // land under the city
  const land = new THREE.Mesh(
    track(new THREE.PlaneGeometry(900, 900)),
    track(new THREE.MeshStandardMaterial({ color: '#3a3438', roughness: 1 })),
  );
  land.rotation.x = -Math.PI / 2;
  land.position.set(-430, -0.08, -150);
  land.receiveShadow = true;
  scene.add(land);

  // beach
  const sandTex = makeSandTexture();
  sandTex.repeat.set(8, 90);
  const beach = new THREE.Mesh(
    track(new THREE.PlaneGeometry(24, 470)),
    track(new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 })),
  );
  beach.rotation.x = -Math.PI / 2;
  beach.rotation.z = 0;
  beach.position.set(26.5, -0.06, -110);
  beach.receiveShadow = true;
  scene.add(beach);

  /* ---------------- Buildings ---------------- */
  const addRoofDetails = (group: THREE.Group, w: number, d: number, h: number, glass: boolean) => {
    const slab = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3)), roofMat);
    slab.position.set(0, h + 0.12, 0);
    slab.castShadow = cfg.shadow > 0;
    group.add(slab);
    if (glass) {
      const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.2, 12, 6)), darkMetalMat);
      spire.position.set(0, h + 6.2, 0);
      group.add(spire);
      const crown = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.5, 3.2, d * 0.5)), concreteMat);
      crown.position.set(0, h + 1.9, 0);
      group.add(crown);
    } else {
      const unit = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.28, 1.5, d * 0.3)), concreteMat);
      unit.position.set(w * 0.15, h + 0.9, -d * 0.1);
      group.add(unit);
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.42, 1.1, d * 0.18)), concreteMat);
      cap.position.set(-w * 0.1, h + 0.75, d * 0.2);
      group.add(cap);
    }
  };

  const buildHotel = (spec: { x: number; z: number; w: number; d: number; h: number; base: string; accent: string; lit?: number; dest?: DestSpec }) => {
    const { mat, cols, rows } = getFacade(spec.base, spec.accent, spec.lit ?? 0.34, Math.abs(Math.round(spec.z / 6)) % FACADE_STYLES.length);
    const h = spec.h;
    const tiers = [
      { w: spec.w, d: spec.d, h: h * 0.6, y: 0 },
      { w: spec.w * 0.78, d: spec.d * 0.84, h: h * 0.26, y: h * 0.6, x: -spec.w * 0.05 },
      { w: spec.w * 0.5, d: spec.d * 0.62, h: h * 0.14, y: h * 0.86, x: -spec.w * 0.09 },
    ];
    const geo = mergeTiers(tiers, cols, rows);
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cfg.shadow > 0;
    mesh.receiveShadow = true;
    group.add(mesh);
    addRoofDetails(group, spec.w * 0.5, spec.d * 0.62, h + 0.02, false);

    const frontX = spec.x + spec.w / 2;
    // canopy / awning
    const awn = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.22, Math.min(spec.d * 0.72, 10))), getAwningMat(spec.accent));
    awn.position.set(frontX + 1.1, 4.0, spec.z);
    awn.castShadow = cfg.shadow > 0;
    scene.add(awn);

    if (spec.dest) {
      const d = spec.dest;
      // accent corner strips
      const stripMat = track(
        new THREE.MeshStandardMaterial({
          color: d.accent,
          emissive: new THREE.Color(d.accent),
          emissiveIntensity: 0.1,
          roughness: 0.5,
        }),
      );
      accentMaterials.push({ mat: stripMat, max: 1.8 });
      [-1, 1].forEach((side) => {
        const strip = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, h * 0.86, 0.35)), stripMat);
        strip.position.set(frontX + 0.08, h * 0.45, spec.z + side * (spec.d * 0.42));
        scene.add(strip);
      });
      // facade sign facing the boulevard
      addSign(d.sign, d.accent, frontX + 0.22, h * 0.71, spec.z, Math.min(11, spec.w * 0.62), false);
      // blade sign seen along the street
      addSign(d.sign, d.accent, frontX + 1.4, h * 0.55, spec.z, 8.5, true);
      // warm entrance glow
      const door = new THREE.Mesh(track(new THREE.PlaneGeometry(spec.d * 0.5, 3.2)), track(new THREE.MeshBasicMaterial({ color: d.accent, transparent: true, opacity: 0.0, toneMapped: false })));
      door.rotation.y = Math.PI / 2;
      door.position.set(frontX + 0.12, 2.2, spec.z);
      scene.add(door);
      neonMaterials.push({ mat: door.material as THREE.MeshBasicMaterial, day: 0, night: 0.55 });
    }
    scene.add(group);
  };

  const buildTower = (x: number, z: number, w: number, d: number, h: number) => {
    const { mat, cols, rows } = getGlass(0.4);
    const tiers = [
      { w, d, h: h * 0.82, y: 0 },
      { w: w * 0.72, d: d * 0.72, h: h * 0.12, y: h * 0.82 },
      { w: w * 0.4, d: d * 0.4, h: h * 0.06, y: h * 0.94 },
    ];
    const geo = mergeTiers(tiers, cols, rows);
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cfg.shadow > 0;
    group.add(mesh);
    addRoofDetails(group, w * 0.4, d * 0.4, h, true);
    scene.add(group);
  };

  const buildRearBlock = (x: number, z: number, w: number, d: number, h: number, idx: number) => {
    const palettes = [
      ['#e3c7ad', '#c98a6a'],
      ['#d9b2a8', '#c9796a'],
      ['#cdd6cc', '#7aa39a'],
      ['#e6d2b6', '#d19a6a'],
      ['#d9c2c8', '#c07f96'],
    ];
    const [base, accent] = palettes[idx % palettes.length];
    const { mat, cols, rows } = getFacade(base, accent, 0.4, idx);
    const tiers = [
      { w, d, h: h * 0.72, y: 0 },
      { w: w * 0.7, d: d * 0.7, h: h * 0.28, y: h * 0.72 },
    ];
    const geo = mergeTiers(tiers, cols, rows);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0, z);
    mesh.castShadow = cfg.shadow > 0;
    scene.add(mesh);
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.7 + 0.3, 0.4, d * 0.7 + 0.3)), roofMat);
    roof.position.set(x, h + 0.15, z);
    scene.add(roof);
  };

  // Boulevard hotels (destinations are part of the same row)
  const ROW: Array<{ z: number; w: number; d: number; h: number; base: string; accent: string; sign?: string }> = [
    { z: 88, w: 20, d: 17, h: 17, base: '#f3d3bd', accent: '#ffb347' },
    { z: 64, w: 16, d: 15, h: 23, base: '#efc4b6', accent: '#ff6a55' },
    { z: 14, w: 15, d: 14, h: 27, base: '#d9c8d4', accent: '#e07a8f' },
    { z: -34, w: 14, d: 14, h: 19, base: '#ecd9bb', accent: '#f6c36a' },
    { z: -80, w: 14, d: 14, h: 29, base: '#e6c8bd', accent: '#ff8a65' },
    { z: -126, w: 18, d: 16, h: 24, base: '#d6d9cc', accent: '#3fd0c9' },
    { z: -152, w: 20, d: 18, h: 19, base: '#f1d2be', accent: '#ffb347' },
    { z: -178, w: 16, d: 15, h: 27, base: '#e2cbd1', accent: '#e07a8f' },
  ];
  const allRow = [...DESTINATIONS.map((d) => ({ ...d })), ...ROW].sort((a, b) => b.z - a.z);

  const destAnchor = new Map<string, THREE.Vector3>();
  allRow.forEach((entry) => {
    const x = FRONT_X - entry.w / 2;
    const isDest = 'id' in entry && DEST_IDS.has((entry as DestSpec).id);
    buildHotel({
      x,
      z: entry.z,
      w: entry.w,
      d: entry.d,
      h: entry.h,
      base: entry.base,
      accent: entry.accent,
      lit: isDest ? 0.4 : 0.32,
      dest: isDest ? (entry as DestSpec) : undefined,
    });
    if (isDest) {
      const id = (entry as DestSpec).id;
      destAnchor.set(id, new THREE.Vector3(FRONT_X + 2.0, entry.h * 0.66, entry.z));
    }
  });

  // Rear blocks
  for (let i = 0; i < 9; i++) {
    const z = 92 - i * 32 + (rng() - 0.5) * 8;
    const x = -44 - rng() * 26;
    buildRearBlock(x, z, 18 + rng() * 10, 16 + rng() * 8, 22 + rng() * 18, i);
  }

  // Downtown towers
  const towerSpots: Array<[number, number, number, number, number]> = [
    [-36, -206, 20, 20, 64],
    [-66, -226, 22, 22, 92],
    [-98, -208, 18, 18, 56],
    [-52, -252, 20, 20, 108],
    [-88, -264, 22, 22, 120],
    [-118, -242, 18, 18, 74],
    [-30, -272, 18, 18, 82],
    [-72, -292, 20, 20, 96],
    [-108, -286, 20, 20, 88],
    [-132, -212, 16, 16, 50],
  ];
  towerSpots.forEach(([x, z, w, d, h]) => buildTower(x, z, w, d, h));

  // Distant skyline across the bay (flat silhouettes in fog)
  const farGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const w = 14 + rng() * 18;
    const d = 14 + rng() * 16;
    const h = 18 + rng() * 74;
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(130 + rng() * 260, h / 2, -400 - rng() * 130);
    farGeos.push(g);
  }
  const farGeo = track(mergeGeometries(farGeos, false) as THREE.BufferGeometry);
  farGeos.forEach((g) => g.dispose());
  const farCity = new THREE.Mesh(farGeo, track(new THREE.MeshStandardMaterial({ color: '#3a4560', roughness: 1 })));
  scene.add(farCity);

  /* ---------------- Palms ---------------- */
  const makePalmGeos = () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.1, 2.4, 0.02),
      new THREE.Vector3(0.36, 5.2, 0.06),
      new THREE.Vector3(0.66, 7.5, 0.1),
    ]);
    const trunk = new THREE.TubeGeometry(curve, 8, 0.17, 6, false);
    const top = new THREE.Vector3(0.66, 7.5, 0.1);
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const fronds = 11;
    for (let f = 0; f < fronds; f++) {
      const ang = (f / fronds) * Math.PI * 2 + 0.25;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const px = -dz;
      const pz = dx;
      const len = 3.3 + (f % 3) * 0.35;
      const segs = 6;
      const base = pos.length / 3;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const r = t * len;
        const y = top.y - t * t * 2.2 + Math.sin(t * Math.PI) * 0.45;
        const halfW = Math.sin(Math.PI * Math.min(1, t * 1.12)) * 0.24 + 0.025;
        const cx = top.x + dx * r;
        const cz = top.z + dz * r;
        pos.push(cx + px * halfW, y - halfW * 0.25, cz + pz * halfW);
        pos.push(cx - px * halfW, y - halfW * 0.25, cz - pz * halfW);
        uvs.push(0, t, 1, t);
        if (s < segs) {
          const a = base + s * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const frond = new THREE.BufferGeometry();
    frond.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    frond.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    frond.setIndex(idx);
    frond.computeVertexNormals();
    return { trunk: track(trunk), fronds: track(frond) };
  };
  const palmGeos = makePalmGeos();

  const uTime = { value: 0 };
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#6e5642', roughness: 0.95 }));
  const frondMat = track(new THREE.MeshStandardMaterial({ color: '#2b573c', roughness: 0.85, side: THREE.DoubleSide }));
  frondMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float swayAmt = smoothstep(5.0, 9.0, position.y);
       transformed.x += sin(uTime * 1.15 + position.x * 0.6 + position.z * 0.4) * 0.22 * swayAmt;
       transformed.z += cos(uTime * 0.9 + position.y * 0.5) * 0.14 * swayAmt;`,
    );
  };

  const palmSpots: Array<{ x: number; z: number; s: number; r: number }> = [];
  for (let z = 98; z > -188; z -= 13 + rng() * 3) {
    palmSpots.push({ x: -9.9 - rng() * 0.4, z, s: 0.82 + rng() * 0.3, r: rng() * 6.28 });
    palmSpots.push({ x: 9.9 + rng() * 0.5, z: z - 6.5, s: 0.86 + rng() * 0.34, r: rng() * 6.28 });
    if (rng() > 0.4) palmSpots.push({ x: 17 + rng() * 9, z: z - 3, s: 0.75 + rng() * 0.3, r: rng() * 6.28 });
  }
  const palmUse = palmSpots.slice(0, cfg.palms);
  const dummy = new THREE.Object3D();
  const palmTrunks = new THREE.InstancedMesh(palmGeos.trunk, trunkMat, palmUse.length);
  const palmFronds = new THREE.InstancedMesh(palmGeos.fronds, frondMat, palmUse.length);
  palmUse.forEach((p, i) => {
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(0, p.r, 0);
    dummy.scale.set(p.s, p.s * (0.92 + rng() * 0.18), p.s);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    palmFronds.setMatrixAt(i, dummy.matrix);
  });
  palmTrunks.castShadow = cfg.shadow > 0;
  palmTrunks.frustumCulled = false;
  palmFronds.frustumCulled = false;
  scene.add(palmTrunks, palmFronds);

  /* ---------------- Street lamps ---------------- */
  const poleGeo = track(
    mergeGeometries(
      [
        nonIndexed(new THREE.CylinderGeometry(0.08, 0.13, 6.8, 6).translate(0, 3.4, 0)),
        nonIndexed(new THREE.BoxGeometry(1.4, 0.1, 0.1).translate(0.65, 6.75, 0)),
        nonIndexed(new THREE.BoxGeometry(0.5, 0.2, 0.34).translate(1.28, 6.62, 0)),
      ],
      false,
    ) as THREE.BufferGeometry,
  );
  const lampSpots: Array<{ x: number; z: number; ry: number }> = [];
  for (let z = 92; z > -196; z -= 27) {
    lampSpots.push({ x: -9.2, z, ry: 0 });
    lampSpots.push({ x: 10.4, z: z - 13.5, ry: Math.PI });
  }
  const poleMesh = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampSpots.length);
  const lampMat = track(new THREE.MeshBasicMaterial({ color: '#2c2824', toneMapped: false }));
  const glowGeo = track(new THREE.SphereGeometry(0.24, 10, 6));
  const glowMesh = new THREE.InstancedMesh(glowGeo, lampMat, lampSpots.length);
  lampSpots.forEach((l, i) => {
    dummy.position.set(l.x, 0, l.z);
    dummy.rotation.set(0, l.ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleMesh.setMatrixAt(i, dummy.matrix);
    const dir = l.ry === 0 ? 1 : -1;
    dummy.position.set(l.x + dir * 1.28, 6.48, l.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    glowMesh.setMatrixAt(i, dummy.matrix);
  });
  poleMesh.frustumCulled = false;
  glowMesh.frustumCulled = false;
  poleMesh.castShadow = cfg.shadow > 0;
  scene.add(poleMesh, glowMesh);

  /* ---------------- Elevated coastal highway ---------------- */
  const hwCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(36, 17.5, 168),
      new THREE.Vector3(26, 18.5, 96),
      new THREE.Vector3(24, 19.5, 34),
      new THREE.Vector3(27, 19.0, -36),
      new THREE.Vector3(23, 17.5, -104),
      new THREE.Vector3(22, 16.5, -166),
      new THREE.Vector3(32, 14, -236),
      new THREE.Vector3(52, 10, -300),
    ],
    false,
    'catmullrom',
    0.5,
  );
  const HW_SEGS = 150;
  const hwLength = hwCurve.getLength();
  const hwPts: Array<{ pos: THREE.Vector3; tan: THREE.Vector3; right: THREE.Vector3; v: number }> = [];
  for (let i = 0; i <= HW_SEGS; i++) {
    const u = i / HW_SEGS;
    const pos = hwCurve.getPointAt(u);
    const tan = hwCurve.getTangentAt(u).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    hwPts.push({ pos, tan, right, v: (u * hwLength) / 16 });
  }
  const makeRibbon = (a: THREE.Vector3[], b: THREE.Vector3[], vList: number[], uA = 0, uB = 1) => {
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < a.length; i++) {
      pos.push(a[i].x, a[i].y, a[i].z, b[i].x, b[i].y, b[i].z);
      uvs.push(uA, vList[i], uB, vList[i]);
      if (i < a.length - 1) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return track(g);
  };
  const hwV = hwPts.map((p) => p.v);
  const HW_HALF = 6.6;
  const hwLeft = hwPts.map((p) => p.pos.clone().addScaledVector(p.right, HW_HALF));
  const hwRight = hwPts.map((p) => p.pos.clone().addScaledVector(p.right, -HW_HALF));
  const hwTex = track(roadTex.clone());
  hwTex.repeat.set(1, 1);
  hwTex.wrapS = hwTex.wrapT = THREE.RepeatWrapping;
  hwTex.needsUpdate = true;
  const highwayMat = track(
    new THREE.MeshStandardMaterial({ map: hwTex, roughness: 0.4, metalness: 0.08, side: THREE.DoubleSide }),
  );
  const hwDeck = new THREE.Mesh(makeRibbon(hwLeft, hwRight, hwV), highwayMat);
  hwDeck.receiveShadow = cfg.shadow > 0;
  scene.add(hwDeck);
  const hwUnder = new THREE.Mesh(
    makeRibbon(
      hwLeft.map((p) => p.clone().setY(p.y - 1.05)),
      hwRight.map((p) => p.clone().setY(p.y - 1.05)),
      hwV,
    ),
    track(new THREE.MeshStandardMaterial({ color: '#2e2a30', roughness: 0.95, side: THREE.DoubleSide })),
  );
  scene.add(hwUnder);
  // concrete barriers
  const barrierMat = track(new THREE.MeshStandardMaterial({ color: '#b9aea0', roughness: 0.9, side: THREE.DoubleSide }));
  const hwBarTopL = hwLeft.map((p) => p.clone().setY(p.y + 1.0));
  const hwBarTopR = hwRight.map((p) => p.clone().setY(p.y + 1.0));
  scene.add(new THREE.Mesh(makeRibbon(hwLeft, hwBarTopL, hwV), barrierMat));
  scene.add(new THREE.Mesh(makeRibbon(hwRight, hwBarTopR, hwV), barrierMat));
  // neon edge tubes: pink on the ocean side, cyan on the city side
  const makeNeonTube = (pts: THREE.Vector3[], color: string, outward: number) => {
    const a = pts.map((p, i) => p.clone().addScaledVector(hwPts[i].right, outward * 0.07).setY(p.y + 0.98));
    const b = pts.map((p, i) => p.clone().addScaledVector(hwPts[i].right, outward * 0.07).setY(p.y + 1.16));
    const mat = track(
      new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
    );
    glowMaterials.push({ mat, day: 0.22, night: 0.95 });
    scene.add(new THREE.Mesh(makeRibbon(a, b, hwV), mat));
  };
  makeNeonTube(hwRight, '#ff4f9a', -1);
  makeNeonTube(hwLeft, '#38e8ff', 1);
  // piers and crossbeams
  const pierGeos: THREE.BufferGeometry[] = [];
  for (let i = 6; i < hwPts.length - 4; i += 6) {
    const p = hwPts[i];
    const colH = Math.max(1, p.pos.y - 1.05);
    const col = new THREE.BoxGeometry(1.8, colH, 1.8);
    col.translate(p.pos.x, colH / 2, p.pos.z);
    pierGeos.push(col);
    const beam = new THREE.BoxGeometry(15.4, 1.0, 1.9);
    beam.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-p.tan.x, -p.tan.z)));
    beam.translate(p.pos.x, p.pos.y - 1.55, p.pos.z);
    pierGeos.push(beam);
  }
  const piers = new THREE.Mesh(
    track(mergeGeometries(pierGeos.map(nonIndexed), false) as THREE.BufferGeometry),
    track(new THREE.MeshStandardMaterial({ color: '#8f857c', roughness: 0.92 })),
  );
  pierGeos.forEach((g) => g.dispose());
  piers.castShadow = cfg.shadow > 0;
  piers.receiveShadow = true;
  scene.add(piers);
  // highway lamp posts
  const hwLampIdx: number[] = [];
  for (let i = 4; i < hwPts.length; i += 10) hwLampIdx.push(i);
  const hwPoleMesh = new THREE.InstancedMesh(poleGeo, darkMetalMat, hwLampIdx.length);
  const hwGlowMesh = new THREE.InstancedMesh(glowGeo, lampMat, hwLampIdx.length);
  hwLampIdx.forEach((idx, k) => {
    const p = hwPts[idx];
    const base = p.pos.clone().addScaledVector(p.right, HW_HALF - 0.55);
    const dir = p.right.clone().multiplyScalar(-1);
    dummy.position.copy(base);
    dummy.rotation.set(0, Math.atan2(dir.z, dir.x) * -1, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    hwPoleMesh.setMatrixAt(k, dummy.matrix);
    dummy.position.copy(base).addScaledVector(dir, 1.28).setY(p.pos.y + 6.48);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    hwGlowMesh.setMatrixAt(k, dummy.matrix);
  });
  hwPoleMesh.frustumCulled = false;
  hwGlowMesh.frustumCulled = false;
  hwPoleMesh.castShadow = cfg.shadow > 0;
  scene.add(hwPoleMesh, hwGlowMesh);

  /* ---------------- Cars ---------------- */
  const extrudeProfile = (shape: THREE.Shape, depth: number, bevel: number) =>
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    })
      .rotateY(Math.PI / 2)
      .translate(-(depth + bevel * 2) / 2 - 0.02, 0, 0);

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.3, 0.3);
  bodyShape.lineTo(2.3, 0.3);
  bodyShape.lineTo(2.3, 0.62);
  bodyShape.quadraticCurveTo(2.32, 0.82, 1.7, 0.9);
  bodyShape.lineTo(1.05, 0.98);
  bodyShape.lineTo(-1.6, 0.98);
  bodyShape.lineTo(-2.3, 0.86);
  bodyShape.closePath();

  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.7, 0.94);
  glassShape.lineTo(-0.95, 1.34);
  glassShape.lineTo(0.35, 1.34);
  glassShape.lineTo(1.08, 0.94);
  glassShape.closePath();

  const wheelGeo = track(new THREE.CylinderGeometry(0.37, 0.37, 0.27, 16).rotateZ(Math.PI / 2));
  const carBodyGeo = track(
    mergeGeometries(
      [
        nonIndexed(extrudeProfile(bodyShape, 1.76, 0.07)),
        nonIndexed(new THREE.BoxGeometry(1.42, 0.07, 1.3).translate(0, 1.37, 0.3)),
        nonIndexed(new THREE.BoxGeometry(1.82, 0.16, 0.16).translate(0, 0.44, -2.34)),
        nonIndexed(new THREE.BoxGeometry(1.82, 0.16, 0.16).translate(0, 0.44, 2.34)),
      ],
      false,
    ) as THREE.BufferGeometry,
  );
  const carGlassGeo = track(mergeGeometries([nonIndexed(extrudeProfile(glassShape, 1.62, 0.035))], false) as THREE.BufferGeometry);
  const carLightsGeo = track(
    mergeGeometries(
      [
        nonIndexed(new THREE.BoxGeometry(0.46, 0.1, 0.07).translate(-0.58, 0.72, -2.36)),
        nonIndexed(new THREE.BoxGeometry(0.46, 0.1, 0.07).translate(0.58, 0.72, -2.36)),
      ],
      false,
    ) as THREE.BufferGeometry,
  );
  const carTailGeo = track(
    mergeGeometries(
      [
        nonIndexed(new THREE.BoxGeometry(0.5, 0.09, 0.07).translate(-0.6, 0.84, 2.36)),
        nonIndexed(new THREE.BoxGeometry(0.5, 0.09, 0.07).translate(0.6, 0.84, 2.36)),
      ],
      false,
    ) as THREE.BufferGeometry,
  );

  // shared additive glow assets (headlight pools on the road, taillight trails)
  const makeRadialTex = () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return track(t);
  };
  const makeTrailTex = () => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return track(t);
  };
  const trailGeo = track(new THREE.PlaneGeometry(2.4, 4.4).rotateX(Math.PI / 2));
  const poolGeo = track(new THREE.PlaneGeometry(7.5, 9).rotateX(-Math.PI / 2));
  const trailMat = track(
    new THREE.MeshBasicMaterial({
      map: makeTrailTex(),
      color: '#ff2a4a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  glowMaterials.push({ mat: trailMat, day: 0, night: 0.55 });
  const poolMat = track(
    new THREE.MeshBasicMaterial({
      map: makeRadialTex(),
      color: '#ffe2b0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  glowMaterials.push({ mat: poolMat, day: 0, night: 0.42 });

  const paintColors = ['#ff4f7b', '#f2e6d0', '#2fc7d4', '#1d2a4a', '#ffc65a', '#e0609b', '#3b8f8a'];
  const glassMat = track(new THREE.MeshStandardMaterial({ color: '#2a3e54', roughness: 0.18, metalness: 0.15 }));
  const wheelMat = track(new THREE.MeshStandardMaterial({ color: '#161416', roughness: 0.8 }));
  const headlightMat = track(new THREE.MeshBasicMaterial({ color: '#2a2622', toneMapped: false }));
  const taillightMat = track(new THREE.MeshBasicMaterial({ color: '#2a1412', toneMapped: false }));

  interface CarRig {
    group: THREE.Group;
    wheels: THREE.Mesh[];
    speed: number;
    offset: number;
    kind: 'street' | 'highway';
    laneX: number;
    dir: number;
    laneOffset: number;
    spin: number;
  }
  const createCar = (paint: string) => {
    const group = new THREE.Group();
    const paintMat = track(
      new THREE.MeshStandardMaterial({ color: paint, roughness: 0.3, metalness: 0.2 }),
    );
    const body = new THREE.Mesh(carBodyGeo, paintMat);
    body.castShadow = cfg.shadow > 0;
    const glass = new THREE.Mesh(carGlassGeo, glassMat);
    const lights = new THREE.Mesh(carLightsGeo, headlightMat);
    const tails = new THREE.Mesh(carTailGeo, taillightMat);
    group.add(body, glass, lights, tails);
    const wheels: THREE.Mesh[] = [];
    ([
      [-0.88, -1.42],
      [0.88, -1.42],
      [-0.88, 1.42],
      [0.88, 1.42],
    ] as Array<[number, number]>).forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.37, wz);
      group.add(w);
      wheels.push(w);
    });
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.position.set(0, 0.8, 4.62);
    group.add(trail);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(0, 0.08, -6.4);
    group.add(pool);
    return { group, wheels };
  };

  const cars: CarRig[] = [];
  const laneDefs = [
    { x: -5.4, dir: 1 },
    { x: -1.9, dir: 1 },
    { x: 1.9, dir: -1 },
    { x: 5.4, dir: -1 },
  ];
  for (let i = 0; i < cfg.cars; i++) {
    const lane = laneDefs[i % laneDefs.length];
    const { group, wheels } = createCar(paintColors[i % paintColors.length]);
    scene.add(group);
    cars.push({
      group,
      wheels,
      speed: 12 + rng() * 5,
      offset: rng() * 350,
      kind: 'street',
      laneX: lane.x,
      dir: lane.dir,
      laneOffset: 0,
      spin: rng() * 6,
    });
  }
  // right-hand traffic on the elevated highway: offsets are lateral to the curve
  const hwLaneDefs = [
    { o: 4.8, dir: 1 },
    { o: 1.7, dir: 1 },
    { o: -1.7, dir: -1 },
    { o: -4.8, dir: -1 },
  ];
  for (let i = 0; i < cfg.hwCars; i++) {
    const lane = hwLaneDefs[i % hwLaneDefs.length];
    const { group, wheels } = createCar(paintColors[(i + 2) % paintColors.length]);
    scene.add(group);
    cars.push({
      group,
      wheels,
      speed: 22 + rng() * 8,
      offset: rng(),
      kind: 'highway',
      laneX: 0,
      dir: lane.dir,
      laneOffset: lane.o,
      spin: rng() * 6,
    });
  }

  const hwPos = new THREE.Vector3();
  const hwTan = new THREE.Vector3();
  const hwRightV = new THREE.Vector3();
  const updateCars = (t: number, dt: number) => {
    for (const c of cars) {
      if (c.kind === 'street') {
        const span = 350;
        const travel = mod(c.offset + t * c.speed, span);
        const z = c.dir === -1 ? 112 - travel : -238 + travel;
        c.group.position.set(c.laneX, 0, z);
        c.group.rotation.set(0, c.dir === 1 ? Math.PI : 0, 0);
      } else {
        const u = mod(c.offset + (c.dir * t * c.speed) / hwLength, 1);
        hwCurve.getPointAt(u, hwPos);
        hwCurve.getTangentAt(u, hwTan).normalize();
        hwRightV.set(-hwTan.z, 0, hwTan.x).normalize();
        hwPos.addScaledVector(hwRightV, c.laneOffset);
        hwPos.y += 0.03;
        c.group.position.copy(hwPos);
        // car front is -z, so look away from the target
        c.group.lookAt(hwPos.x - hwTan.x * c.dir, hwPos.y - hwTan.y * c.dir, hwPos.z - hwTan.z * c.dir);
      }
      c.spin += (c.speed * dt) / 0.37;
      for (const w of c.wheels) w.rotation.x = -c.spin;
    }
  };

  /* ---------------- Lights ---------------- */
  const hemi = new THREE.HemisphereLight(0xffcfa6, 0x4a3340, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd6ae, 3.4);
  sun.position.set(170, 24, -102);
  if (cfg.shadow > 0) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 620;
    sun.shadow.camera.left = -170;
    sun.shadow.camera.right = 170;
    sun.shadow.camera.top = 160;
    sun.shadow.camera.bottom = -160;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
  }
  const sunTarget = new THREE.Object3D();
  sunTarget.position.set(-20, 0, -60);
  scene.add(sunTarget);
  sun.target = sunTarget;
  scene.add(sun);

  /* ---------------- State ---------------- */
  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();
  const palA = new THREE.Color();
  const palB = new THREE.Color();
  const sunDir = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const focusPos = new THREE.Vector3();
  const focusLook = new THREE.Vector3();
  const proj = new THREE.Vector3();

  const FOCUS_POS = new Map<string, THREE.Vector3>();
  const FOCUS_LOOK = new Map<string, THREE.Vector3>();
  DESTINATIONS.forEach((d) => {
    FOCUS_POS.set(d.id, new THREE.Vector3(9.5, 8.2, d.z + 24));
    FOCUS_LOOK.set(d.id, new THREE.Vector3(FRONT_X + 0.5, d.h * 0.5, d.z));
  });

  let pTarget = 0;
  let pCur = 0;
  let pxT = 0;
  let pyT = 0;
  let pxC = 0;
  let pyC = 0;
  let time = 0;
  let paused = false;
  let disposed = false;
  let raf = 0;
  let last = performance.now();

  let focusId: string | null = null;
  let focusWeight = 0;
  let focusP0 = 0;

  let dprScale = 1;
  let lowFpsStep = 0;
  let warmup = 1.6;
  let fpsAccum = 0;
  let fpsFrames = 0;

  /* ---------------- Resize ---------------- */
  const applySize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const base = Math.min(window.devicePixelRatio || 1, cfg.dpr);
    const dpr = Math.max(0.7, base * dprScale);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const onResize = () => applySize();
  window.addEventListener('resize', onResize);
  applySize();

  /* ---------------- Palette application ---------------- */
  const applyPalette = (mood: number) => {
    const t = clamp01(mood) * (PALETTES.length - 1);
    const i = Math.min(PALETTES.length - 2, Math.floor(t));
    const f = t - i;
    const a = PALETTES[i];
    const b = PALETTES[i + 1];

    const mixC = (key: keyof Palette, target: THREE.Color) => {
      palA.set(a[key] as string);
      palB.set(b[key] as string);
      target.copy(palA).lerp(palB, f);
    };
    const mixN = (key: keyof Palette) => (a[key] as number) + ((b[key] as number) - (a[key] as number)) * f;

    mixC('top', skyU.uTop.value);
    mixC('horizon', skyU.uHorizon.value);
    mixC('bottom', skyU.uBottom.value);
    mixC('sun', skyU.uSunColor.value);
    mixC('cloud', skyU.uCloud.value);
    mixC('fog', waterU.uFogColor.value);
    mixC('waterDeep', waterU.uDeep.value);
    mixC('waterShallow', waterU.uShallow.value);
    waterU.uSkyTop.value.copy(skyU.uTop.value);
    waterU.uSkyHorizon.value.copy(skyU.uHorizon.value);
    waterU.uSunColor.value.copy(skyU.uSunColor.value);

    const night = mixN('night');
    skyU.uNight.value = night;
    waterU.uNight.value = night;

    const sa = new THREE.Vector3(...a.sunDir).normalize();
    const sb = new THREE.Vector3(...b.sunDir).normalize();
    sunDir.copy(sa).lerp(sb, f).normalize();
    skyU.uSunDir.value.copy(sunDir);
    waterU.uSunDir.value.copy(sunDir);

    const fogCol = waterU.uFogColor.value;
    (scene.fog as THREE.Fog).color.copy(fogCol);
    (scene.fog as THREE.Fog).near = mixN('fogNear');
    (scene.fog as THREE.Fog).far = mixN('fogFar');
    waterU.uFogNear.value = (scene.fog as THREE.Fog).near;
    waterU.uFogFar.value = (scene.fog as THREE.Fog).far;

    mixC('hemiSky', tmpA);
    mixC('hemiGround', tmpB);
    hemi.color.copy(tmpA);
    hemi.groundColor.copy(tmpB);
    hemi.intensity = mixN('hemiInt');
    sun.intensity = mixN('sunInt');
    mixC('sunColor', sun.color);
    sun.position.copy(sunDir).multiplyScalar(190).add(sunTarget.position);
    renderer.toneMappingExposure = mixN('exposure');

    // emissive lights come on as the sun goes down
    const on = smoothstep(0.15, 0.7, night);
    litMaterials.forEach(({ mat, max }) => {
      mat.emissiveIntensity = on * max;
    });
    accentMaterials.forEach(({ mat, max }) => {
      mat.emissiveIntensity = 0.05 + on * max;
    });
    neonMaterials.forEach(({ mat, day, night: n }) => {
      mat.opacity = day + (n - day) * on;
    });
    glowMaterials.forEach(({ mat, day, night: n }) => {
      mat.opacity = day + (n - day) * on;
    });
    // street lamps
    if (on > 0.02) {
      lampMat.color.setRGB(1.0 * on, 0.83 * on, 0.58 * on);
      headlightMat.color.setRGB(0.95 * on + 0.08, 0.9 * on + 0.07, 0.8 * on + 0.06);
      taillightMat.color.setRGB(0.9 * on + 0.08, 0.12 * on + 0.03, 0.08 * on + 0.03);
    } else {
      lampMat.color.setRGB(0.17, 0.15, 0.13);
      headlightMat.color.setRGB(0.16, 0.15, 0.13);
      taillightMat.color.setRGB(0.16, 0.08, 0.07);
    }
  };

  /* ---------------- Frame ---------------- */
  const tick = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const rawDt = (now - last) / 1000;
    last = now;
    if (paused || document.hidden) {
      warmup = 1.6;
      fpsAccum = 0;
      fpsFrames = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    time += dt;

    pCur += (pTarget - pCur) * (1 - Math.exp(-dt * 3.4));
    pxC += (pxT - pxC) * (1 - Math.exp(-dt * 2.6));
    pyC += (pyT - pyC) * (1 - Math.exp(-dt * 2.6));

    const mood = smoothstep(0.2, 0.95, pCur);
    applyPalette(mood);
    skyU.uTime.value = time;
    waterU.uTime.value = time;
    uTime.value = time;

    // ---- camera from scroll path ----
    const fov = sampleCamera(pCur, camPos, camLook);
    let targetFov = fov;
    let w = 0;
    if (focusId) {
      const fp = FOCUS_POS.get(focusId);
      const fl = FOCUS_LOOK.get(focusId);
      if (fp && fl) {
        focusPos.copy(fp);
        focusLook.copy(fl);
        targetFov = 38;
        w = 1;
      }
    }
    focusWeight += (w - focusWeight) * (1 - Math.exp(-dt * 4.2));
    if (focusWeight > 0.001) {
      camPos.lerp(focusPos, focusWeight);
      camLook.lerp(focusLook, focusWeight);
      targetFov = targetFov + (fov - targetFov) * (1 - focusWeight);
    }

    // subtle pointer parallax
    const par = 1 - focusWeight * 0.7;
    camPos.x += pxC * 1.3 * par + Math.sin(time * 0.19) * 0.22;
    camPos.y += -pyC * 0.5 * par + Math.sin(time * 0.27) * 0.08;
    camLook.x += pxC * 2.4 * par;
    camLook.y += -pyC * 1.1 * par;

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    const aspectComp = Math.min(1.45, Math.max(1, Math.pow(1.5 / Math.max(0.4, camera.aspect), 0.5)));
    const fovAdj = targetFov * aspectComp;
    if (Math.abs(camera.fov - fovAdj) > 0.02) {
      camera.fov = fovAdj;
      camera.updateProjectionMatrix();
    }
    sky.position.copy(camera.position);

    updateCars(time, dt);

    renderer.render(scene, camera);

    // ---- project destination anchors for HTML markers ----
    if (opts.onAnchors) {
      const anchors: Record<string, AnchorPoint> = {};
      destAnchor.forEach((pt, id) => {
        proj.copy(pt).project(camera);
        const inFront = proj.z > -1 && proj.z < 1;
        const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
        const dist = camera.position.distanceTo(pt);
        const visible = inFront && pCur > 0.3 && dist < 135 && dist > 8 && sx > -80 && sx < window.innerWidth + 80 && sy > -80 && sy < window.innerHeight + 80;
        anchors[id] = { x: sx, y: sy, visible };
      });
      opts.onAnchors(anchors);
    }

    // ---- adaptive quality ----
    if (opts.tier !== 'low') {
      if (warmup > 0) {
        warmup -= rawDt;
      } else {
        fpsAccum += rawDt;
        fpsFrames++;
        if (fpsAccum > 2.4) {
          const avg = fpsAccum / fpsFrames;
          fpsAccum = 0;
          fpsFrames = 0;
          if (avg > 0.036 && lowFpsStep < 2) {
            lowFpsStep++;
            dprScale *= 0.8;
            applySize();
          }
        }
      }
    }
  };

  // First render so the canvas is never blank.
  applyPalette(0);
  tick(performance.now());

  /* ---------------- Public API ---------------- */
  return {
    setScroll(p: number) {
      const next = clamp01(p);
      if (focusId && Math.abs(next - focusP0) > 0.02) {
        focusId = null;
        opts.onFocusChange?.(null);
      }
      pTarget = next;
    },
    setPointer(x: number, y: number) {
      pxT = Math.min(1, Math.max(-1, x));
      pyT = Math.min(1, Math.max(-1, y));
    },
    focus(id: string) {
      if (!DEST_IDS.has(id)) return;
      focusId = id;
      focusP0 = pTarget;
      opts.onFocusChange?.(id);
    },
    clearFocus() {
      if (!focusId) return;
      focusId = null;
      opts.onFocusChange?.(null);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
