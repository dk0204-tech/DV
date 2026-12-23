import * as THREE from 'three';

/* -------------------------------------------------------------------------- */
/*  Small helpers                                                             */
/* -------------------------------------------------------------------------- */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ctx2d(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return ctx;
}

function texture(canvas: HTMLCanvasElement, opts: { repeat?: boolean; srgb?: boolean } = {}): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.repeat !== false) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function rgb(c: [number, number, number], k = 1): string {
  return `rgb(${Math.round(Math.min(255, c[0] * k))}, ${Math.round(Math.min(255, c[1] * k))}, ${Math.round(Math.min(255, c[2] * k))})`;
}

/* -------------------------------------------------------------------------- */
/*  Ground / surface tile textures                                            */
/* -------------------------------------------------------------------------- */

export type GroundKind = 'asphalt' | 'paving' | 'sand' | 'grass' | 'roof' | 'wood' | 'terracotta' | 'concrete';

// Static procedural textures are generated once per page session and reused when the
// map is re-entered. Disposal on unmount only releases the GPU copy; the canvas/texture
// objects stay valid and upload again on the next mount.
const groundCache = new Map<GroundKind, THREE.CanvasTexture>();
const facadeCache = new Map<string, FacadeTextures>();

export function groundTexture(kind: GroundKind): THREE.CanvasTexture {
  const cached = groundCache.get(kind);
  if (cached) return cached;
  const S = 256;
  const ctx = ctx2d(S, S);
  const rand = mulberry32(kind.length * 977 + kind.charCodeAt(0) * 31);

  const speckle = (count: number, colors: string[], maxSize = 2.4, maxAlpha = 0.14) => {
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = rand() * maxAlpha;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      const s = 0.6 + rand() * maxSize;
      ctx.fillRect(rand() * S, rand() * S, s, s);
    }
    ctx.globalAlpha = 1;
  };

  switch (kind) {
    case 'asphalt': {
      ctx.fillStyle = '#41424a';
      ctx.fillRect(0, 0, S, S);
      // faint tonal patches
      for (let i = 0; i < 14; i++) {
        ctx.globalAlpha = 0.06;
        ctx.fillStyle = rand() > 0.5 ? '#5c5b60' : '#2c2d34';
        ctx.beginPath();
        ctx.ellipse(rand() * S, rand() * S, 20 + rand() * 60, 12 + rand() * 34, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      speckle(3600, ['#8b8a8c', '#2a2a30', '#6c6b70', '#d0c4b2'], 2, 0.16);
      break;
    }
    case 'paving': {
      ctx.fillStyle = '#cfc2b0';
      ctx.fillRect(0, 0, S, S);
      speckle(2200, ['#e5dac8', '#b3a693', '#c1b49f'], 2.2, 0.2);
      ctx.strokeStyle = 'rgba(110, 96, 80, 0.34)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (i * S) / 4);
        ctx.lineTo(S, (i * S) / 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo((i * S) / 4, 0);
        ctx.lineTo((i * S) / 4, S);
        ctx.stroke();
      }
      break;
    }
    case 'sand': {
      ctx.fillStyle = '#e8cfa2';
      ctx.fillRect(0, 0, S, S);
      speckle(3800, ['#f4e1bd', '#c9a878', '#d8b98a', '#fff1d6'], 2.4, 0.24);
      // soft ripples
      ctx.strokeStyle = 'rgba(180, 140, 95, 0.16)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        const y = rand() * S;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 16) {
          const yy = y + Math.sin((x / S) * Math.PI * 2 + i) * 5;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      break;
    }
    case 'grass': {
      ctx.fillStyle = '#70874c';
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 26; i++) {
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = rand() > 0.5 ? '#8ba05e' : '#5a7140';
        ctx.beginPath();
        ctx.ellipse(rand() * S, rand() * S, 14 + rand() * 34, 10 + rand() * 26, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      speckle(3200, ['#93a968', '#4e6538', '#7f9557'], 2.2, 0.3);
      break;
    }
    case 'roof': {
      ctx.fillStyle = '#6f6862';
      ctx.fillRect(0, 0, S, S);
      speckle(3000, ['#8b837b', '#534d49', '#9a9087'], 2.6, 0.26);
      break;
    }
    case 'wood': {
      ctx.fillStyle = '#8b6a4c';
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 8; i++) {
        const y = (i * S) / 8;
        ctx.fillStyle = i % 2 ? 'rgba(50,32,18,0.28)' : 'rgba(255,220,170,0.08)';
        ctx.fillRect(0, y, S, 3);
        ctx.fillStyle = 'rgba(45, 28, 14, 0.16)';
        ctx.fillRect(0, y + 4, S, 1);
      }
      speckle(1400, ['#6d5038', '#a98864'], 3, 0.2);
      break;
    }
    case 'terracotta': {
      ctx.fillStyle = '#bb6046';
      ctx.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 16) {
        ctx.fillStyle = 'rgba(80, 30, 18, 0.26)';
        ctx.fillRect(0, y, S, 3);
        ctx.fillStyle = 'rgba(255, 196, 150, 0.14)';
        ctx.fillRect(0, y + 3, S, 2);
        for (let x = (y / 16) % 2 ? 0 : 12; x < S; x += 24) {
          ctx.fillStyle = 'rgba(80, 30, 18, 0.18)';
          ctx.fillRect(x, y, 2, 16);
        }
      }
      speckle(1600, ['#d57b5c', '#8f4533'], 2, 0.2);
      break;
    }
    case 'concrete':
    default: {
      ctx.fillStyle = '#c9bcaa';
      ctx.fillRect(0, 0, S, S);
      speckle(2600, ['#ded2c0', '#aa9d8a', '#bdb09d'], 2.4, 0.2);
      break;
    }
  }

  const tex = texture(ctx.canvas);
  groundCache.set(kind, tex);
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  Facade textures (diffuse + emissive windows)                              */
/* -------------------------------------------------------------------------- */

export interface FacadeTextures {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
}

const GLASS_VARIANTS: Array<{ base: [number, number, number]; sheen: [number, number, number]; frame: string; spandrel: string }> = [
  { base: [38, 66, 90], sheen: [120, 154, 174], frame: '#a3b8c0', spandrel: '#1a2835' },
  { base: [94, 71, 54], sheen: [182, 144, 104], frame: '#d6b68f', spandrel: '#2c211a' },
  { base: [50, 84, 104], sheen: [134, 170, 186], frame: '#bfd2d8', spandrel: '#22333f' },
  { base: [76, 100, 112], sheen: [174, 194, 200], frame: '#d5e0e2', spandrel: '#33444d' },
];

export function glassFacade(variant: number): FacadeTextures {
  const key = `glass-${variant % GLASS_VARIANTS.length}`;
  const cached = facadeCache.get(key);
  if (cached) return cached;
  const v = GLASS_VARIANTS[variant % GLASS_VARIANTS.length];
  const S = 512;
  const cols = 8;
  const rows = 8;
  const cw = S / cols;
  const ch = S / rows;
  const m = ctx2d(S, S);
  const e = ctx2d(S, S);
  const rand = mulberry32(1733 + variant * 97);

  m.fillStyle = v.spandrel;
  m.fillRect(0, 0, S, S);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, S, S);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      // spandrel panel
      m.fillStyle = v.spandrel;
      m.fillRect(x, y + ch - 16, cw, 16);
      // glass pane
      const gx = x + 3;
      const gy = y + 3;
      const gw = cw - 6;
      const gh = ch - 22;
      const br = 0.84 + rand() * 0.34;
      const grad = m.createLinearGradient(0, gy, 0, gy + gh);
      grad.addColorStop(0, rgb(v.sheen, br));
      grad.addColorStop(0.42, rgb(v.base, br));
      grad.addColorStop(1, rgb(v.base, 0.68));
      m.fillStyle = grad;
      m.fillRect(gx, gy, gw, gh);
      // reflections: occasional diagonal glint
      if (rand() < 0.3) {
        m.save();
        m.beginPath();
        m.rect(gx, gy, gw, gh);
        m.clip();
        m.fillStyle = 'rgba(255, 232, 205, 0.22)';
        m.beginPath();
        m.moveTo(gx + rand() * gw, gy);
        m.lineTo(gx + gw, gy);
        m.lineTo(gx + gw, gy + gh * (0.35 + rand() * 0.4));
        m.closePath();
        m.fill();
        m.restore();
      }
      // mullions
      m.strokeStyle = v.frame;
      m.globalAlpha = 0.55;
      m.lineWidth = 1.6;
      m.beginPath();
      m.moveTo(gx + gw / 2, gy);
      m.lineTo(gx + gw / 2, gy + gh);
      m.moveTo(gx, gy + gh * 0.52);
      m.lineTo(gx + gw, gy + gh * 0.52);
      m.stroke();
      m.globalAlpha = 1;
      m.strokeStyle = v.frame;
      m.lineWidth = 2.2;
      m.strokeRect(gx, gy, gw, gh);
      // fin between panes
      m.fillStyle = v.frame;
      m.globalAlpha = 0.5;
      m.fillRect(x, y, 2.2, ch);
      m.globalAlpha = 1;

      // emissive interiors
      if (rand() < 0.19) {
        e.fillStyle = rand() < 0.5 ? '#ffd596' : '#ffc47f';
        e.globalAlpha = 0.5 + rand() * 0.45;
        e.fillRect(gx + 2, gy + 2, gw - 4, gh * 0.86);
        e.fillStyle = 'rgba(0,0,0,0.28)';
        for (let b = 0; b < 4; b++) e.fillRect(gx + 2, gy + 5 + b * 10, gw - 4, 2);
        e.globalAlpha = 1;
      }
    }
  }

  // warm sky sheen across the whole curtain wall
  const sh = m.createLinearGradient(0, 0, S, S);
  sh.addColorStop(0, 'rgba(255, 224, 196, 0.2)');
  sh.addColorStop(0.35, 'rgba(255, 224, 196, 0.03)');
  sh.addColorStop(0.68, 'rgba(140, 170, 200, 0.07)');
  sh.addColorStop(1, 'rgba(10, 20, 35, 0.16)');
  m.fillStyle = sh;
  m.fillRect(0, 0, S, S);

  const built = { map: texture(m.canvas), emissive: texture(e.canvas) };
  facadeCache.set(key, built);
  return built;
}

const STUCCO_VARIANTS: Array<{ wall: string; shade: string; trim: string; shutter: string }> = [
  { wall: '#ecdbc4', shade: '#d4bfa4', trim: '#f9f1e2', shutter: '#7b9288' },
  { wall: '#e5b3a8', shade: '#c9978c', trim: '#fcefe7', shutter: '#4f7e77' },
  { wall: '#bcd8c7', shade: '#a2c2b0', trim: '#f7f2e6', shutter: '#c88c72' },
  { wall: '#f0d5a3', shade: '#dabe88', trim: '#fcf4e3', shutter: '#5f7f8c' },
];

export function stuccoFacade(variant: number, seed = 0): FacadeTextures {
  const key = `stucco-${variant % STUCCO_VARIANTS.length}-${seed}`;
  const cached = facadeCache.get(key);
  if (cached) return cached;
  const v = STUCCO_VARIANTS[variant % STUCCO_VARIANTS.length];
  const S = 512;
  const cols = 6;
  const rows = 6;
  const cw = S / cols;
  const ch = S / rows;
  const m = ctx2d(S, S);
  const e = ctx2d(S, S);
  const rand = mulberry32(401 + variant * 53 + seed * 17);

  m.fillStyle = v.wall;
  m.fillRect(0, 0, S, S);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, S, S);

  // stucco grain
  for (let i = 0; i < 2600; i++) {
    m.globalAlpha = 0.05 + rand() * 0.06;
    m.fillStyle = rand() > 0.5 ? '#ffffff' : '#5a4a3a';
    m.fillRect(rand() * S, rand() * S, 1.6, 1.6 + rand() * 2);
  }
  m.globalAlpha = 1;

  for (let r = 0; r < rows; r++) {
    const y = r * ch;
    // floor belt course
    m.fillStyle = v.shade;
    m.globalAlpha = 0.55;
    m.fillRect(0, y, S, 4);
    m.globalAlpha = 1;
    m.fillStyle = v.trim;
    m.fillRect(0, y + 4, S, 2);

    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      // subtle bay shading on the left edge
      m.fillStyle = v.shade;
      m.globalAlpha = 0.22;
      m.fillRect(x, y, 3, ch);
      m.globalAlpha = 1;

      const ww = 36;
      const wh = 50;
      const wx = x + (cw - ww) / 2;
      const wy = y + 20;

      // shutters
      if (rand() < 0.55) {
        m.fillStyle = v.shutter;
        m.globalAlpha = 0.85;
        m.fillRect(wx - 10, wy + 1, 8, wh - 2);
        m.fillRect(wx + ww + 2, wy + 1, 8, wh - 2);
        m.globalAlpha = 1;
      }
      // trim frame
      m.fillStyle = v.trim;
      m.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // glass
      const g = m.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, rand() > 0.4 ? '#5e7d8c' : '#3a5361');
      g.addColorStop(0.5, '#253a47');
      g.addColorStop(1, '#18272f');
      m.fillStyle = g;
      m.fillRect(wx, wy, ww, wh);
      // mullions
      m.strokeStyle = v.trim;
      m.lineWidth = 2;
      m.beginPath();
      m.moveTo(wx + ww / 2, wy);
      m.lineTo(wx + ww / 2, wy + wh);
      m.moveTo(wx, wy + wh * 0.5);
      m.lineTo(wx + ww, wy + wh * 0.5);
      m.stroke();
      // small sill
      m.fillStyle = v.trim;
      m.fillRect(wx - 7, wy + wh + 4, ww + 14, 4);
      // warm lit window
      if (rand() < 0.26) {
        e.fillStyle = rand() < 0.5 ? '#ffd899' : '#ffc782';
        e.globalAlpha = 0.58 + rand() * 0.34;
        e.fillRect(wx + 1.5, wy + 1.5, ww - 3, wh - 3);
        e.fillStyle = 'rgba(0,0,0,0.3)';
        e.fillRect(wx + 1.5, wy + 1.5, ww - 3, rand() < 0.5 ? wh * 0.35 : 0);
        e.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        e.globalAlpha = 1;
      }
    }
  }

  const built = { map: texture(m.canvas), emissive: texture(e.canvas) };
  facadeCache.set(key, built);
  return built;
}

export function brickFacade(seed = 0): FacadeTextures {
  const key = `brick-${seed}`;
  const cached = facadeCache.get(key);
  if (cached) return cached;
  const S = 512;
  const cols = 6;
  const rows = 6;
  const cw = S / cols;
  const ch = S / rows;
  const m = ctx2d(S, S);
  const e = ctx2d(S, S);
  const rand = mulberry32(733 + seed * 29);

  m.fillStyle = '#a8684f';
  m.fillRect(0, 0, S, S);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, S, S);

  // brick courses
  for (let y = 0; y < S; y += 8) {
    m.fillStyle = 'rgba(70, 36, 24, 0.25)';
    m.fillRect(0, y, S, 1.5);
    const off = (y / 8) % 2 ? 8 : 0;
    for (let x = off; x < S; x += 16) {
      m.fillStyle = 'rgba(70, 36, 24, 0.18)';
      m.fillRect(x, y, 1.4, 8);
    }
    if (rand() < 0.5) {
      m.globalAlpha = 0.12;
      m.fillStyle = rand() > 0.5 ? '#d28a66' : '#5b3022';
      m.fillRect(rand() * S, y, 16, 8);
      m.globalAlpha = 1;
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      // stone lintel band
      m.fillStyle = '#d9c8ae';
      m.fillRect(x, y, cw, 8);
      m.fillStyle = '#8a7a64';
      m.fillRect(x, y + 8, cw, 2);
      const ww = 38;
      const wh = 46;
      const wx = x + (cw - ww) / 2;
      const wy = y + 22;
      m.fillStyle = '#e3d5bf';
      m.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      const g = m.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, '#587586');
      g.addColorStop(0.55, '#263b48');
      g.addColorStop(1, '#16242c');
      m.fillStyle = g;
      m.fillRect(wx, wy, ww, wh);
      m.strokeStyle = '#d7c7ae';
      m.lineWidth = 2;
      m.beginPath();
      m.moveTo(wx + ww / 2, wy);
      m.lineTo(wx + ww / 2, wy + wh);
      m.stroke();
      if (rand() < 0.22) {
        e.fillStyle = '#ffd18f';
        e.globalAlpha = 0.55 + rand() * 0.35;
        e.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        e.globalAlpha = 1;
      }
    }
  }

  const built = { map: texture(m.canvas), emissive: texture(e.canvas) };
  facadeCache.set(key, built);
  return built;
}

/** Brick warehouse with tall industrial windows — used by the Marina Garage. */
export function warehouseFacade(): FacadeTextures {
  const key = 'warehouse';
  const cached = facadeCache.get(key);
  if (cached) return cached;
  const S = 512;
  const m = ctx2d(S, S);
  const e = ctx2d(S, S);
  const rand = mulberry32(9121);
  m.fillStyle = '#a56248';
  m.fillRect(0, 0, S, S);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 10) {
    m.fillStyle = 'rgba(64, 30, 20, 0.25)';
    m.fillRect(0, y, S, 2);
    const off = (y / 10) % 2 ? 12 : 0;
    for (let x = off; x < S; x += 24) {
      m.fillStyle = 'rgba(64, 30, 20, 0.18)';
      m.fillRect(x, y, 2, 10);
    }
  }
  // two large multi-pane windows in four bays
  for (let bx = 0; bx < 4; bx++) {
    for (let by = 0; by < 2; by++) {
      const wx = bx * 128 + 24;
      const wy = by * 256 + 40;
      const ww = 80;
      const wh = 168;
      m.fillStyle = '#2e3a36';
      m.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
      const g = m.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, '#7f9ba0');
      g.addColorStop(0.45, '#39535c');
      g.addColorStop(1, '#1d2b31');
      m.fillStyle = g;
      m.fillRect(wx, wy, ww, wh);
      m.strokeStyle = '#243531';
      m.lineWidth = 4;
      for (let i = 1; i < 4; i++) {
        m.beginPath();
        m.moveTo(wx + (i * ww) / 4, wy);
        m.lineTo(wx + (i * ww) / 4, wy + wh);
        m.stroke();
      }
      for (let i = 1; i < 6; i++) {
        m.beginPath();
        m.moveTo(wx, wy + (i * wh) / 6);
        m.lineTo(wx + ww, wy + (i * wh) / 6);
        m.stroke();
      }
      if (rand() < 0.8) {
        e.fillStyle = '#ffcf8c';
        e.globalAlpha = 0.28 + rand() * 0.22;
        e.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        e.globalAlpha = 1;
      }
    }
    // cream pilaster between bays
    m.fillStyle = 'rgba(240, 228, 206, 0.75)';
    m.fillRect(bx * 128 + 118, 0, 10, S);
  }
  // top cornice
  m.fillStyle = '#efe2cb';
  m.fillRect(0, 0, S, 20);
  m.fillStyle = 'rgba(90, 60, 40, 0.35)';
  m.fillRect(0, 20, S, 5);
  const built = { map: texture(m.canvas), emissive: texture(e.canvas) };
  facadeCache.set(key, built);
  return built;
}

/* -------------------------------------------------------------------------- */
/*  Sprites, labels and signs                                                 */
/* -------------------------------------------------------------------------- */

export function glowTexture(): THREE.CanvasTexture {
  const S = 128;
  const ctx = ctx2d(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.62)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = texture(ctx.canvas, { repeat: false });
  tex.anisotropy = 1;
  return tex;
}

/** Flowing dash strip for the visual city route (white on transparent, tinted by material colour). */
export function dashTexture(): THREE.CanvasTexture {
  const W = 64;
  const H = 256;
  const ctx = ctx2d(W, H);
  ctx.clearRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 16, 0, H - 16);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.22, 'rgba(255,255,255,1)');
  grad.addColorStop(0.78, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  const x = W * 0.5 - 11;
  ctx.beginPath();
  ctx.roundRect(x, 26, 22, H - 52, 11);
  ctx.fill();
  // bright leading tip
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(W / 2, H - 62, 8, 0, Math.PI * 2);
  ctx.fill();
  const tex = texture(ctx.canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export interface LabelTexture {
  texture: THREE.CanvasTexture;
  aspect: number;
}

type CtxWithSpacing = CanvasRenderingContext2D & { letterSpacing?: string };

/** Dark glass pill label used by destination markers. */
export function markerLabelTexture(number: string, name: string, accent: string): LabelTexture {
  const H = 104;
  const padX = 30;
  const probe = ctx2d(8, 8);
  const nameFont = '600 46px "Oswald Variable", "Arial Narrow", Arial, sans-serif';
  probe.font = nameFont;
  const nameW = probe.measureText(name.toUpperCase()).width;
  const numFont = '600 34px "IBM Plex Mono", Consolas, monospace';
  probe.font = numFont;
  const numW = probe.measureText(number).width;
  const W = Math.ceil(padX + 20 + 14 + numW + 16 + nameW + padX + 8);
  const ctx = ctx2d(W, H);
  const r = 26;
  // pill background
  ctx.beginPath();
  ctx.roundRect(3, 3, W - 6, H - 6, r);
  ctx.fillStyle = 'rgba(9, 10, 23, 0.86)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.75;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // accent dot
  ctx.beginPath();
  ctx.arc(padX + 10, H / 2, 10, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  // number
  ctx.textBaseline = 'middle';
  ctx.font = numFont;
  ctx.fillStyle = accent;
  ctx.fillText(number, padX + 34, H / 2 + 2);
  // name
  ctx.font = nameFont;
  ctx.fillStyle = '#f6ecdd';
  (ctx as CtxWithSpacing).letterSpacing = '2px';
  ctx.fillText(name.toUpperCase(), padX + 34 + numW + 18, H / 2 + 2);
  const tex = texture(ctx.canvas, { repeat: false });
  tex.anisotropy = 4;
  return { texture: tex, aspect: W / H };
}

/** Subtle district name floating over the city. */
export function districtLabelTexture(text: string): LabelTexture {
  const H = 72;
  const probe = ctx2d(8, 8);
  const font = '600 34px "IBM Plex Mono", Consolas, monospace';
  probe.font = font;
  (probe as CtxWithSpacing).letterSpacing = '8px';
  const w = probe.measureText(text.toUpperCase()).width + 80;
  const ctx = ctx2d(Math.ceil(w), H);
  ctx.font = font;
  (ctx as CtxWithSpacing).letterSpacing = '8px';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(6, 8, 18, 0.9)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(247, 238, 223, 0.92)';
  ctx.fillText(text.toUpperCase(), w / 2, H / 2 + 2);
  const tex = texture(ctx.canvas, { repeat: false });
  tex.anisotropy = 2;
  return { texture: tex, aspect: w / H };
}

/** Glowing landmark sign. */
export function signTexture(text: string, accent = '#ffb65e'): THREE.CanvasTexture {
  const W = 512;
  const H = 112;
  const ctx = ctx2d(W, H);
  ctx.fillStyle = 'rgba(14, 12, 22, 0.94)';
  ctx.beginPath();
  ctx.roundRect(2, 2, W - 4, H - 4, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = '600 56px "Oswald Variable", "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  (ctx as CtxWithSpacing).letterSpacing = '4px';
  ctx.fillText(text.toUpperCase(), W / 2, H / 2 + 3);
  const tex = texture(ctx.canvas, { repeat: false });
  tex.anisotropy = 4;
  return tex;
}
