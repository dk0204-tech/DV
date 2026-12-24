import { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { getMission, type MissionId } from '../../data/events';
import { pickTier, usePrefersReducedMotion } from '../../hooks/useEnvironment';
import { cn } from '../../lib/utils';
import { createWorldMap, type WorldMapController, type WorldMapOptions } from '../../engine/worldMap';
import type { DayPhase, EnvMode } from '../../engine/worldMap/environment';
import type { WeatherType } from '../../engine/worldMap/weather';
import { AerialFallback } from './AerialFallback';
import type { MapHandle } from './mapHandle';
import './world-map.css';

export type { MapHandle } from './mapHandle';

interface MapViewportProps {
  selectedId: MissionId | null;
  onSelect: (id: MissionId | null) => void;
  panelOpen: boolean;
  filter?: MissionId | null;
  envMode?: EnvMode;
  envHour?: number;
  weather?: WeatherType;
  onEnvironment?: (hour: number, phase: DayPhase) => void;
}

type Phase = 'loading' | 'ready' | 'restoring' | 'fallback';

interface HoverState {
  id: MissionId;
  x: number;
  y: number;
}

function webglAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('fallback') === '1') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * /world map viewport: mounts the 3D city engine directly into the map viewport,
 * handles WebGL context loss, and falls back to the 2D aerial map when WebGL is
 * unavailable. The engine owns the render loop; React only renders HUD overlays
 * and forwards intent.
 */
export const MapViewport = memo(
  forwardRef<MapHandle, MapViewportProps>(function MapViewport(
  { selectedId, onSelect, panelOpen, filter = null, envMode = 'auto', envHour, weather = 'clear', onEnvironment },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<MapHandle>(null);
  const controllerRef = useRef<WorldMapController | null>(null);
  const reduced = usePrefersReducedMotion();
  const callbacksRef = useRef({ onSelect, selectedId, reduced, filter, panelOpen, onEnvironment });
  callbacksRef.current = { onSelect, selectedId, reduced, filter, panelOpen, onEnvironment };

  const [phase, setPhase] = useState<Phase>('loading');
  const [fallbackReason, setFallbackReason] = useState('3D view unavailable — showing 2D city map');
  const [hover, setHover] = useState<HoverState | null>(null);

  /* ---------------- engine lifecycle (mount once, map page only) ---------------- */
  useEffect(() => {
    if (!webglAvailable()) {
      setPhase('fallback');
      return;
    }
    let cancelled = false;
    let controller: WorldMapController | null = null;
    let lostTimer = 0;

    const boot = () => {
      if (cancelled) return;
      const host = hostRef.current;
      const mount = mountRef.current;
      if (!host || !mount) return;
      try {
        const options: WorldMapOptions = {
          host,
          mount,
          quality: pickTier(),
          reducedMotion: callbacksRef.current.reduced,
          selectedId: callbacksRef.current.selectedId,
          filter: callbacksRef.current.filter,
          panelOpen: callbacksRef.current.panelOpen,
          envMode,
          envHour,
          weather,
          onEnvironment: (hour, phase) => callbacksRef.current.onEnvironment?.(hour, phase),
          onSelect: (id) => callbacksRef.current.onSelect(id),
          onHover: (id, point) => {
            if (id && point) setHover({ id, x: point.x, y: point.y });
            else setHover(null);
          },
          onReady: () => {
            if (!cancelled) setPhase('ready');
          },
          onContextLost: () => {
            if (cancelled) return;
            setHover(null);
            setPhase('restoring');
            window.clearTimeout(lostTimer);
            lostTimer = window.setTimeout(() => {
              if (cancelled) return;
              controller?.dispose();
              controller = null;
              controllerRef.current = null;
              setFallbackReason('3D view could not be restored — showing 2D city map');
              setPhase('fallback');
            }, 6000);
          },
          onContextRestored: () => {
            window.clearTimeout(lostTimer);
            if (!cancelled) setPhase('ready');
          },
        };
        controller = createWorldMap(options);
        controllerRef.current = controller;
      } catch (err) {
        console.error('DATAVISTA 3D map failed to start:', err);
        if (!cancelled) {
          setFallbackReason('3D view unavailable on this device — showing 2D city map');
          setPhase('fallback');
        }
      }
    };

    // Start the engine right away. A microtask keeps the mount and cleanup in
    // step under React StrictMode so the scene is never built twice.
    queueMicrotask(() => {
      if (!cancelled) boot();
    });

    return () => {
      cancelled = true;
      window.clearTimeout(lostTimer);
      controller?.dispose();
      controller = null;
      controllerRef.current = null;
    };
  }, []);

  /* ---------------- sync React intent into the engine ---------------- */
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.setSelected(selectedId);
    controller.setFilter(filter);
    controller.setPanelOpen(panelOpen);
    controller.setReducedMotion(reduced);
  }, [phase, selectedId, filter, panelOpen, reduced]);

  /* ---------------- sync environment intent into the engine ---------------- */
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.setEnvMode(envMode);
    controller.setWeather(weather);
    // In automatic mode the engine clock is the single source of truth; only manual time
    // is pushed back from React (and only to set the requested hour).
    if (envMode === 'manual' && typeof envHour === 'number') controller.setTimeOfDay(envHour);
  }, [phase, envMode, envHour, weather]);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        if (controllerRef.current) controllerRef.current.zoomIn();
        else fallbackRef.current?.zoomIn();
      },
      zoomOut: () => {
        if (controllerRef.current) controllerRef.current.zoomOut();
        else fallbackRef.current?.zoomOut();
      },
      reset: () => {
        if (controllerRef.current) controllerRef.current.reset();
        else fallbackRef.current?.reset();
      },
      focus: (id: MissionId) => {
        if (controllerRef.current) controllerRef.current.focus(id);
        else fallbackRef.current?.focus(id);
      },
    }),
    [],
  );

  if (phase === 'fallback') {
    return (
      <AerialFallback
        ref={fallbackRef}
        selectedId={selectedId}
        onSelect={onSelect}
        panelOpen={panelOpen}
        reason={fallbackReason}
      />
    );
  }

  const hoverMission = hover && hover.id !== selectedId ? getMission(hover.id) : null;
  const tooltipLeft = hover ? Math.min(hover.x + 18, Math.max(12, window.innerWidth - 276)) : 0;
  const tooltipTop = hover ? Math.min(Math.max(hover.y, 96), window.innerHeight - 120) : 0;

  return (
    <div
      ref={hostRef}
      tabIndex={0}
      role="application"
      aria-label="Interactive 3D map of Vista Bay. Drag to orbit, right-drag or Shift-drag to pan, scroll or pinch to zoom. Arrow keys pan, plus and minus zoom, Q and E rotate, and 0 resets the view. Select a destination marker to open its event briefing."
      className="absolute inset-0 select-none overflow-hidden bg-[#0c0d1b] outline-none"
    >
      {/* WebGL canvas mount (engine appends its canvas here) */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* soft vignette over the 3D scene */}
      <div className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(ellipse_at_center,transparent_56%,rgba(7,6,14,0.42)_100%)]" />

      {/* WebGL context-loss recovery state (not shown during normal load) */}
      {phase === 'restoring' && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-[#0c0d1b]/80 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <span className="t-mono-sm text-amber/90">DATAVISTA · VISTA BAY</span>
            <span className="t-display text-[clamp(1.9rem,5.5vw,3rem)] leading-none text-cream">RESTORING THE VIEW</span>
            <span className="t-mono-sm mt-1 text-cream/45">Reconnecting the 3D view</span>
          </div>
        </div>
      )}

      {/* zoom + reset controls */}
      {phase !== 'restoring' && (
        <div
          className={cn(
            'absolute right-4 top-[72px] z-20 flex flex-col gap-px overflow-hidden rounded-sm border border-cream/15 bg-ink/70 backdrop-blur-md transition-[right] duration-700 ease-cinema sm:right-6',
            panelOpen && 'lg:right-[456px]',
          )}
          data-hud
        >
          {[
            { label: '+', aria: 'Zoom in', fn: () => controllerRef.current?.zoomIn() },
            { label: '−', aria: 'Zoom out', fn: () => controllerRef.current?.zoomOut() },
            { label: '⌖', aria: 'Reset map view', fn: () => controllerRef.current?.reset() },
          ].map((b) => (
            <button
              key={b.aria}
              type="button"
              onClick={b.fn}
              aria-label={b.aria}
              data-cursor={b.aria.toUpperCase()}
              className="grid h-10 w-10 place-items-center font-mono text-base text-cream/85 transition-colors hover:bg-amber hover:text-ink"
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      {/* desktop camera hint */}
      <div className="pointer-events-none absolute left-5 top-[78px] z-20 hidden md:block">
        <span className="t-mono-sm text-[9px] text-cream/40 [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">
          DRAG TO ORBIT · RIGHT-DRAG TO PAN · SCROLL TO ZOOM · 0 TO RESET
        </span>
      </div>

      {/* hover preview (desktop) */}
      {phase !== 'restoring' && hover && hoverMission && (
        <div className="wm-tooltip pointer-events-none fixed z-30" style={{ left: tooltipLeft, top: tooltipTop }} role="tooltip">
          <div className="wm-tooltip-inner">
            <span className="wm-tooltip-dot" style={{ background: hoverMission.accent }} aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] font-semibold tracking-[0.18em]" style={{ color: hoverMission.accent }}>
                  {hoverMission.number}
                </span>
                <span className="t-condensed truncate text-[13px] tracking-[0.14em] text-cream">{hoverMission.name}</span>
              </div>
              <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-cream/55">
                {hoverMission.category} · {hoverMission.district}
              </div>
              <div className="mt-1.5 font-mono text-[8px] uppercase tracking-[0.2em] text-cream/40">CLICK TO OPEN BRIEFING</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
  }),
);
