import type { MissionId } from '../../data/events';

/** Quality tiers for the /world 3D map. */
export type MapQuality = 'high' | 'mid' | 'low';

export interface QualityConfig {
  pixelRatio: number;
  antialias: boolean;
  shadows: boolean;
  shadowSize: number;
  anisotropy: number;
  /** Fraction of background traffic cars to keep. */
  traffic: number;
  /** Fraction of palm / round trees to keep. */
  palms: number;
  trees: number;
  glow: boolean;
  /** 2 = rich, 1 = simple, 0 = minimal water shading. */
  waterDetail: number;
}

export const QUALITY: Record<MapQuality, QualityConfig> = {
  high: {
    pixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowSize: 2048,
    anisotropy: 8,
    traffic: 1,
    palms: 1,
    trees: 1,
    glow: true,
    waterDetail: 2,
  },
  mid: {
    pixelRatio: 1.5,
    antialias: true,
    shadows: true,
    shadowSize: 1024,
    anisotropy: 4,
    traffic: 0.62,
    palms: 0.72,
    trees: 0.7,
    glow: true,
    waterDetail: 1,
  },
  low: {
    pixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowSize: 512,
    anisotropy: 2,
    traffic: 0.34,
    palms: 0.5,
    trees: 0.45,
    glow: false,
    waterDetail: 0,
  },
};

/** Marker placement inside the 3D city (world x / z, metres). */
export interface WorldSpot {
  x: number;
  z: number;
  stem: number;
  district: string;
  shape: 'diamond' | 'gem' | 'cube' | 'cone';
}

export const WORLD_SPOTS: Record<MissionId, WorldSpot> = {
  workshops: { x: -60, z: 8, stem: 9, district: 'MARINA DISTRICT', shape: 'diamond' },
  speakers: { x: 24, z: -44.5, stem: 11, district: 'DOWNTOWN', shape: 'gem' },
  hackathons: { x: 95, z: -8.5, stem: 10, district: 'CORAL ISLE', shape: 'cube' },
  internships: { x: -4, z: 38, stem: 9.5, district: 'PALM HEIGHTS', shape: 'cone' },
};

/** Arrival point / start of the in-city visual route. */
export const ARRIVAL = { x: 10, z: 72 };

/** City road grid. Streets run north-south (constant x); avenues run east-west (constant z). */
export const STREETS_X = [-74, -46, -18, 10, 38, 64];
export const AVENUES_Z = [-94, -66, -38, -12, 16, 46, 72];
export const STREET_HALF = 2.5;
export const AVENUE_HALF = 3;

/** Vertical levels (y in metres). */
export const LEVELS = {
  water: 0,
  land: 0.3,
  road: 0.4,
  marking: 0.415,
  block: 0.58,
  ground: 0.62,
  route: 0.7,
  bridge: 1.45,
  bridgeRoute: 1.58,
  highway: 7.0,
} as const;

export const LAND = { x0: -80, x1: 74, z0: -102, z1: 98 };
export const EAST_SHORE = 74;
export const WEST_SHORE_BASE = -90;

/** Wavy western shoreline. */
export function shoreX(z: number): number {
  return WEST_SHORE_BASE + 4.2 * Math.sin(z * 0.045) + 2.2 * Math.cos(z * 0.021 + 0.8);
}

/** Coral Isle (centre + radii of the ellipse). */
export const ISLAND = { x: 107, z: -6, rx: 19.5, rz: 15.5 };

/** Bridge from the mainland promenade to Coral Isle at z = -12. */
export const BRIDGE = {
  z: -12,
  x0: 72,
  x1: 90.2,
  rampUp: 77.6,
  rampDown: 86.6,
  half: 3.1,
  top: LEVELS.bridge,
};

/** Elevated coastal highway across the south edge of the map. */
export const HIGHWAY = {
  z: 92,
  x0: -180,
  x1: 200,
  half: 5.4,
  top: LEVELS.highway,
};

/** Sun direction (normalised) — low in the west-north-west for a golden-hour coastal sky. */
export const SUN_DIR = [-0.74, 0.17, -0.24] as const;

export const PALETTE = {
  fog: 0xe4ac91,
  skyHorizon: 0xf8c29b,
  skyMid: 0xd88292,
  skyZenith: 0x31457f,
  sun: 0xffcf9c,
  hemiSky: 0xffcfae,
  hemiGround: 0x4f4046,
  waterDeep: 0x0d3550,
  waterShallow: 0x1e6677,
  waterHorizon: 0xeab08c,
} as const;
