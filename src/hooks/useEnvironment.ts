import { useEffect, useMemo, useState } from 'react';

export type PerfTier = 'high' | 'mid' | 'low';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}

export function useIsTouch(): boolean {
  return useMediaQuery('(hover: none), (pointer: coarse)');
}

export function detectWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('quality') === 'low') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

/** Decide a quality tier from device hints and URL override (?quality=low|mid|high). */
export function pickTier(): PerfTier {
  const override = new URLSearchParams(window.location.search).get('quality');
  if (override === 'low' || override === 'mid' || override === 'high') return override;
  const nav = navigator as NavigatorWithMemory;
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 4;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  if (coarse || small) return mem <= 4 || cores <= 4 ? 'low' : 'mid';
  if (cores <= 4 || mem <= 4) return 'low';
  if (cores <= 8 || mem <= 8) return 'mid';
  return 'high';
}

export interface Environment {
  reducedMotion: boolean;
  isTouch: boolean;
  webgl: boolean;
  tier: PerfTier;
  /** Full 3D world is used; false means the cinematic image fallback is used. */
  use3D: boolean;
}

export function useEnvironment(): Environment {
  const reducedMotion = usePrefersReducedMotion();
  const isTouch = useIsTouch();
  const [webgl, setWebgl] = useState<boolean>(true);
  useEffect(() => {
    setWebgl(detectWebGL());
  }, []);
  return useMemo<Environment>(() => {
    const tier = pickTier();
    const forceFallback = new URLSearchParams(window.location.search).get('quality') === 'low';
    const use3D = webgl && !reducedMotion && !forceFallback;
    return { reducedMotion, isTouch, webgl, tier, use3D };
  }, [reducedMotion, isTouch, webgl]);
}
