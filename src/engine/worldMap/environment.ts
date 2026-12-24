import * as THREE from 'three';
import { WEATHER, type WeatherType } from './weather';

export type EnvMode = 'auto' | 'manual';

export type DayPhase = 'afternoon' | 'golden-hour' | 'sunset' | 'blue-hour' | 'night' | 'early-morning';

interface EnvKey {
  hour: number;
  sunDir: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fillColor: number;
  fillIntensity: number;
  skyHorizon: number;
  skyMid: number;
  skyZenith: number;
  sunGlow: number;
  cloudLit: number;
  cloudShade: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  waterDeep: number;
  waterShallow: number;
  waterHorizon: number;
  waterSky: number;
  waterSun: number;
  exposure: number;
  /** 0 = full daylight, 1 = full night. Drives windows, lamps and vehicle lights. */
  night: number;
  cloudCover: number;
  envIntensity: number;
}

/**
 * Keyframes around a 24h coastal day. The 16.6h (golden hour) key matches the
 * original DATAVISTA palette so the first frame keeps its established identity.
 */
const KEYS: EnvKey[] = [
  {
    hour: 0,
    sunDir: [0.42, 0.5, 0.46], sunColor: 0x9cb4ff, sunIntensity: 0.55,
    hemiSky: 0x3b4a82, hemiGround: 0x11121d, hemiIntensity: 0.38,
    fillColor: 0x5c70ba, fillIntensity: 0.18,
    skyHorizon: 0x1d2b57, skyMid: 0x111b3f, skyZenith: 0x05091d,
    sunGlow: 0x9db4ff, cloudLit: 0x39456e, cloudShade: 0x0e142a,
    fogColor: 0x111a37, fogNear: 230, fogFar: 680,
    waterDeep: 0x04101f, waterShallow: 0x0b2a40, waterHorizon: 0x1a2854, waterSky: 0x16234a, waterSun: 0x9fb5e8,
    exposure: 1.15, night: 1, cloudCover: 0.36, envIntensity: 0.22,
  },
  {
    hour: 4.8,
    sunDir: [0.5, 0.38, 0.44], sunColor: 0xa7b8ff, sunIntensity: 0.55,
    hemiSky: 0x404e86, hemiGround: 0x12141f, hemiIntensity: 0.4,
    fillColor: 0x6276be, fillIntensity: 0.19,
    skyHorizon: 0x233463, skyMid: 0x142046, skyZenith: 0x070c22,
    sunGlow: 0xa5b6ff, cloudLit: 0x43507a, cloudShade: 0x121a32,
    fogColor: 0x162140, fogNear: 235, fogFar: 690,
    waterDeep: 0x051324, waterShallow: 0x0d2e45, waterHorizon: 0x1f2f5e, waterSky: 0x192750, waterSun: 0xa3b7e8,
    exposure: 1.14, night: 0.98, cloudCover: 0.38, envIntensity: 0.24,
  },
  {
    hour: 6.6,
    sunDir: [0.8, 0.22, 0.12], sunColor: 0xffc79a, sunIntensity: 2.1,
    hemiSky: 0xf3cec2, hemiGround: 0x4d414a, hemiIntensity: 0.7,
    fillColor: 0x8fa6dd, fillIntensity: 0.3,
    skyHorizon: 0xf2bfa8, skyMid: 0xb487b4, skyZenith: 0x3c5892,
    sunGlow: 0xffd0a4, cloudLit: 0xffd9c4, cloudShade: 0xa987a8,
    fogColor: 0xdab3ab, fogNear: 290, fogFar: 860,
    waterDeep: 0x0a2c47, waterShallow: 0x1d6274, waterHorizon: 0xe9b49e, waterSky: 0x7d98c2, waterSun: 0xffddb6,
    exposure: 1.04, night: 0.42, cloudCover: 0.45, envIntensity: 0.6,
  },
  {
    hour: 13.5,
    sunDir: [-0.32, 0.8, 0.26], sunColor: 0xfff1d8, sunIntensity: 3.35,
    hemiSky: 0xd7e7ff, hemiGround: 0x5d5b55, hemiIntensity: 1.0,
    fillColor: 0x9ab4e8, fillIntensity: 0.34,
    skyHorizon: 0xbcd9ee, skyMid: 0x76a9d8, skyZenith: 0x2a5f9f,
    sunGlow: 0xfff4dc, cloudLit: 0xffffff, cloudShade: 0xb9c7d9,
    fogColor: 0xcfe0ec, fogNear: 380, fogFar: 980,
    waterDeep: 0x0a3a5c, waterShallow: 0x2a8ba0, waterHorizon: 0xb9d4e2, waterSky: 0x6fa4d8, waterSun: 0xffffff,
    exposure: 1.0, night: 0.02, cloudCover: 0.42, envIntensity: 1.0,
  },
  {
    hour: 16.6,
    sunDir: [-0.74, 0.17, -0.24], sunColor: 0xffc18c, sunIntensity: 3.25,
    hemiSky: 0xffcfae, hemiGround: 0x4f4046, hemiIntensity: 0.76,
    fillColor: 0x8ea6dd, fillIntensity: 0.3,
    skyHorizon: 0xf8c29b, skyMid: 0xd88292, skyZenith: 0x31457f,
    sunGlow: 0xffcf9c, cloudLit: 0xffd9c0, cloudShade: 0xf5b3a3,
    fogColor: 0xe4ac91, fogNear: 300, fogFar: 880,
    waterDeep: 0x0d3550, waterShallow: 0x1e6677, waterHorizon: 0xeab08c, waterSky: 0x5f7bb0, waterSun: 0xffe0b0,
    exposure: 1.04, night: 0.72, cloudCover: 0.55, envIntensity: 1.0,
  },
  {
    hour: 18.3,
    sunDir: [-0.88, 0.05, -0.2], sunColor: 0xff9860, sunIntensity: 2.5,
    hemiSky: 0xffb48f, hemiGround: 0x45324a, hemiIntensity: 0.62,
    fillColor: 0x8a80c8, fillIntensity: 0.28,
    skyHorizon: 0xffa56e, skyMid: 0xd0607a, skyZenith: 0x362d6b,
    sunGlow: 0xffa56e, cloudLit: 0xffb183, cloudShade: 0xd07286,
    fogColor: 0xd98d76, fogNear: 265, fogFar: 800,
    waterDeep: 0x0b2a45, waterShallow: 0x1d5c72, waterHorizon: 0xf09a78, waterSky: 0x6a5a9a, waterSun: 0xffb27e,
    exposure: 1.03, night: 0.88, cloudCover: 0.6, envIntensity: 0.7,
  },
  {
    hour: 19.7,
    sunDir: [-0.7, -0.06, -0.2], sunColor: 0x9a8cd8, sunIntensity: 0.65,
    hemiSky: 0x6b7fc0, hemiGround: 0x1c2038, hemiIntensity: 0.44,
    fillColor: 0x7f95d6, fillIntensity: 0.3,
    skyHorizon: 0x4a5b9a, skyMid: 0x253568, skyZenith: 0x0e1738,
    sunGlow: 0x9a8cd8, cloudLit: 0x6974a6, cloudShade: 0x27305a,
    fogColor: 0x2e3866, fogNear: 245, fogFar: 720,
    waterDeep: 0x081a33, waterShallow: 0x133a55, waterHorizon: 0x3b4a86, waterSky: 0x283a72, waterSun: 0x9fa8e0,
    exposure: 1.08, night: 0.96, cloudCover: 0.42, envIntensity: 0.4,
  },
  {
    hour: 21,
    sunDir: [0.42, 0.5, 0.46], sunColor: 0x9cb4ff, sunIntensity: 0.55,
    hemiSky: 0x3b4a82, hemiGround: 0x11121d, hemiIntensity: 0.38,
    fillColor: 0x5c70ba, fillIntensity: 0.18,
    skyHorizon: 0x1d2b57, skyMid: 0x111b3f, skyZenith: 0x05091d,
    sunGlow: 0x9db4ff, cloudLit: 0x39456e, cloudShade: 0x0e142a,
    fogColor: 0x111a37, fogNear: 230, fogFar: 680,
    waterDeep: 0x04101f, waterShallow: 0x0b2a40, waterHorizon: 0x1a2854, waterSky: 0x16234a, waterSun: 0x9fb5e8,
    exposure: 1.15, night: 1, cloudCover: 0.36, envIntensity: 0.22,
  },
  {
    hour: 24,
    sunDir: [0.42, 0.5, 0.46], sunColor: 0x9cb4ff, sunIntensity: 0.55,
    hemiSky: 0x3b4a82, hemiGround: 0x11121d, hemiIntensity: 0.38,
    fillColor: 0x5c70ba, fillIntensity: 0.18,
    skyHorizon: 0x1d2b57, skyMid: 0x111b3f, skyZenith: 0x05091d,
    sunGlow: 0x9db4ff, cloudLit: 0x39456e, cloudShade: 0x0e142a,
    fogColor: 0x111a37, fogNear: 230, fogFar: 680,
    waterDeep: 0x04101f, waterShallow: 0x0b2a40, waterHorizon: 0x1a2854, waterSky: 0x16234a, waterSun: 0x9fb5e8,
    exposure: 1.15, night: 1, cloudCover: 0.36, envIntensity: 0.22,
  },
];

/** Real seconds for a complete 24h automatic cycle. */
export const AUTO_CYCLE_SECONDS = 300;
/** Default start time: golden hour, matching the established DATAVISTA look. */
export const DEFAULT_HOUR = 16.6;

export function phaseForHour(hour: number): DayPhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 9.5) return 'early-morning';
  if (h >= 9.5 && h < 15.8) return 'afternoon';
  if (h >= 15.8 && h < 17.7) return 'golden-hour';
  if (h >= 17.7 && h < 19.0) return 'sunset';
  if (h >= 19.0 && h < 20.4) return 'blue-hour';
  return 'night';
}

export const PHASE_LABEL: Record<DayPhase, string> = {
  afternoon: 'AFTERNOON',
  'golden-hour': 'GOLDEN HOUR',
  sunset: 'SUNSET',
  'blue-hour': 'BLUE HOUR',
  night: 'NIGHT',
  'early-morning': 'EARLY MORNING',
};

export function clockLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Render-ready state shared by every environmental system. Reused, no per-frame allocation. */
export interface EnvironmentState {
  hour: number;
  phase: DayPhase;
  night: number;
  cloudCover: number;
  wind: number;
  chop: number;
  rain: number;
  wetness: number;
  exposure: number;
  envIntensity: number;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  skyHorizon: THREE.Color;
  skyMid: THREE.Color;
  skyZenith: THREE.Color;
  sunGlow: THREE.Color;
  cloudLit: THREE.Color;
  cloudShade: THREE.Color;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  waterDeep: THREE.Color;
  waterShallow: THREE.Color;
  waterHorizon: THREE.Color;
  waterSky: THREE.Color;
  waterSun: THREE.Color;
}

const cA = new THREE.Color();
const cB = new THREE.Color();

function lerpColor(out: THREE.Color, a: number, b: number, t: number): void {
  cA.setHex(a);
  cB.setHex(b);
  out.copy(cA).lerp(cB, t);
}

export interface EnvironmentOptions {
  mode?: EnvMode;
  hour?: number;
  weather?: WeatherType;
}

/** Central environmental time controller: the single source of truth for lighting and atmosphere. */
export class EnvironmentController {
  mode: EnvMode;
  weather: WeatherType;
  private hourValue: number;
  readonly state: EnvironmentState;

  constructor(options: EnvironmentOptions = {}) {
    this.mode = options.mode ?? 'auto';
    this.weather = options.weather ?? 'clear';
    this.hourValue = ((options.hour ?? DEFAULT_HOUR) % 24 + 24) % 24;
    this.state = {
      hour: this.hourValue,
      phase: phaseForHour(this.hourValue),
      night: 0, cloudCover: 0, wind: 1, chop: 1, rain: 0, wetness: 0, exposure: 1, envIntensity: 1,
      sunDir: new THREE.Vector3(),
      sunColor: new THREE.Color(), sunIntensity: 1,
      hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemiIntensity: 1,
      fillColor: new THREE.Color(), fillIntensity: 1,
      skyHorizon: new THREE.Color(), skyMid: new THREE.Color(), skyZenith: new THREE.Color(),
      sunGlow: new THREE.Color(), cloudLit: new THREE.Color(), cloudShade: new THREE.Color(),
      fogColor: new THREE.Color(), fogNear: 300, fogFar: 880,
      waterDeep: new THREE.Color(), waterShallow: new THREE.Color(), waterHorizon: new THREE.Color(),
      waterSky: new THREE.Color(), waterSun: new THREE.Color(),
    };
    this.sample();
  }

  get hour(): number {
    return this.hourValue;
  }

  get phase(): DayPhase {
    return phaseForHour(this.hourValue);
  }

  setMode(mode: EnvMode): void {
    this.mode = mode;
  }

  setHour(hour: number): void {
    if (!Number.isFinite(hour)) return;
    this.hourValue = ((hour % 24) + 24) % 24;
  }

  setWeather(weather: WeatherType): void {
    this.weather = weather;
  }

  /** Advance the automatic clock; returns true when the hour changed. */
  advance(dt: number): boolean {
    if (this.mode !== 'auto' || dt <= 0) return false;
    this.hourValue = (this.hourValue + (dt * 24) / AUTO_CYCLE_SECONDS) % 24;
    return true;
  }

  sample(): EnvironmentState {
    const h = this.hourValue;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].hour <= h) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = THREE.MathUtils.clamp((h - a.hour) / Math.max(1e-6, b.hour - a.hour), 0, 1);
    const s = this.state;
    const w = WEATHER[this.weather];

    s.hour = h;
    s.phase = phaseForHour(h);
    s.night = THREE.MathUtils.lerp(a.night, b.night, t);
    s.cloudCover = Math.min(1.25, THREE.MathUtils.lerp(a.cloudCover, b.cloudCover, t) * w.cloudScale);
    s.wind = w.windScale;
    s.chop = w.chopScale;
    s.rain = w.precipitation;
    s.wetness = w.wetness;
    s.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t) * w.exposureScale;
    s.envIntensity = THREE.MathUtils.lerp(a.envIntensity, b.envIntensity, t);

    s.sunDir
      .set(THREE.MathUtils.lerp(a.sunDir[0], b.sunDir[0], t), THREE.MathUtils.lerp(a.sunDir[1], b.sunDir[1], t), THREE.MathUtils.lerp(a.sunDir[2], b.sunDir[2], t))
      .normalize();
    lerpColor(s.sunColor, a.sunColor, b.sunColor, t);
    s.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t) * w.sunScale;
    lerpColor(s.hemiSky, a.hemiSky, b.hemiSky, t);
    lerpColor(s.hemiGround, a.hemiGround, b.hemiGround, t);
    s.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t) * w.hemiScale * (1 + (w.fogScale - 1) * 0.05);
    lerpColor(s.fillColor, a.fillColor, b.fillColor, t);
    s.fillIntensity = THREE.MathUtils.lerp(a.fillIntensity, b.fillIntensity, t);
    lerpColor(s.skyHorizon, a.skyHorizon, b.skyHorizon, t);
    lerpColor(s.skyMid, a.skyMid, b.skyMid, t);
    lerpColor(s.skyZenith, a.skyZenith, b.skyZenith, t);
    lerpColor(s.sunGlow, a.sunGlow, b.sunGlow, t);
    lerpColor(s.cloudLit, a.cloudLit, b.cloudLit, t);
    lerpColor(s.cloudShade, a.cloudShade, b.cloudShade, t);
    lerpColor(s.fogColor, a.fogColor, b.fogColor, t);
    s.fogNear = THREE.MathUtils.lerp(a.fogNear, b.fogNear, t) * (0.94 + (w.fogScale - 1) * 0.25);
    s.fogFar = THREE.MathUtils.lerp(a.fogFar, b.fogFar, t) / w.fogScale;
    lerpColor(s.waterDeep, a.waterDeep, b.waterDeep, t);
    lerpColor(s.waterShallow, a.waterShallow, b.waterShallow, t);
    lerpColor(s.waterHorizon, a.waterHorizon, b.waterHorizon, t);
    lerpColor(s.waterSky, a.waterSky, b.waterSky, t);
    lerpColor(s.waterSun, a.waterSun, b.waterSun, t);
    return s;
  }
}

export { WEATHER, type WeatherType };
