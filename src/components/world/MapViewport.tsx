import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { getMission, MISSIONS, type Mission, type MissionId } from '../../data/events';
import { SITE } from '../../data/site';
import { cn } from '../../lib/utils';

export interface MapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  focus: (id: MissionId) => void;
}

interface MapViewportProps {
  selectedId: MissionId | null;
  onSelect: (id: MissionId | null) => void;
  labelsOn: boolean;
  panelOpen: boolean;
}

interface Camera {
  zoom: number;
  tx: number;
  ty: number;
}

const HOME = { x: 54, y: 83 };
const MIN_ZOOM = 1;
const MAX_ZOOM = 2.9;

const DISTRICTS = [
  { label: 'MARINA DISTRICT', x: 22, y: 60 },
  { label: 'DOWNTOWN', x: 68, y: 27 },
  { label: 'CORAL ISLE', x: 84, y: 57 },
  { label: 'PALM HEIGHTS', x: 37, y: 78 },
  { label: 'BLUEWATER BAY', x: 9, y: 24 },
];

/**
 * Interactive aerial map: pan, zoom, focus camera with GSAP, animated markers,
 * target lock, route line, live coordinates and compass.
 */
export const MapViewport = forwardRef<MapHandle, MapViewportProps>(function MapViewport(
  { selectedId, onSelect, labelsOn, panelOpen },
  ref,
) {
  const vpRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);

  const [size, setSize] = useState({ vw: 1280, vh: 720 });
  const [dragging, setDragging] = useState(false);

  const geo = useMemo(() => {
    const A = SITE.map.aspect;
    const { vw, vh } = size;
    let w: number;
    let h: number;
    if (vw / vh > A) {
      w = vw;
      h = vw / A;
    } else {
      h = vh;
      w = vh * A;
    }
    return { w, h, left: (vw - w) / 2, top: (vh - h) / 2, vw, vh };
  }, [size]);

  const geoRef = useRef(geo);
  geoRef.current = geo;
  const cam = useRef<Camera>({ zoom: 1, tx: 0, ty: 0 });
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;

  const selectedMission = getMission(selectedId);

  /* ---------------- camera helpers ---------------- */
  const clampCam = useCallback((c: Camera) => {
    const g = geoRef.current;
    c.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.zoom));
    const maxX = Math.max(0, (g.w * c.zoom - g.vw) / 2);
    const maxY = Math.max(0, (g.h * c.zoom - g.vh) / 2);
    c.tx = Math.min(maxX, Math.max(-maxX, c.tx));
    c.ty = Math.min(maxY, Math.max(-maxY, c.ty));
  }, []);

  const apply = useCallback(() => {
    const c = cam.current;
      if (worldRef.current) {
      worldRef.current.style.transform = `translate3d(${c.tx.toFixed(2)}px, ${c.ty.toFixed(2)}px, 0) scale(${c.zoom.toFixed(4)})`;
    }
  }, []);

  const animateTo = useCallback(
    (target: Camera, duration = 1.4, ease = 'power3.inOut') => {
      const t: Camera = { ...target };
      clampCam(t);
      const c = cam.current;
      gsap.killTweensOf(c);
      if (duration <= 0.01) {
        c.zoom = t.zoom;
        c.tx = t.tx;
        c.ty = t.ty;
        apply();
        return;
      }
      gsap.to(c, {
        zoom: t.zoom,
        tx: t.tx,
        ty: t.ty,
        duration,
        ease,
        overwrite: true,
        onUpdate: apply,
        onComplete: apply,
      });
    },
    [apply, clampCam],
  );

  const focus = useCallback(
    (id: MissionId, duration = 1.5) => {
      const m = getMission(id);
      if (!m) return;
      const g = geoRef.current;
      const desktop = g.vw >= 1024;
      const z = desktop ? 1.85 : Math.min(2.1, Math.max(1.55, g.vw / 380));
      const ax = desktop ? Math.max(150, (g.vw - 470) / 2) : g.vw * 0.5;
      const ay = desktop ? g.vh * 0.47 : g.vh * 0.27;
      const wx = (m.map.x / 100 - 0.5) * g.w;
      const wy = (m.map.y / 100 - 0.5) * g.h;
      animateTo({ zoom: z, tx: ax - g.vw / 2 - z * wx, ty: ay - g.vh / 2 - z * wy }, duration);
    },
    [animateTo],
  );

  const reset = useCallback(() => {
    animateTo({ zoom: 1, tx: 0, ty: 0 }, 1.2);
  }, [animateTo]);

  const zoomBy = useCallback(
    (factor: number) => {
      const c = cam.current;
      const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.zoom * factor));
      const ratio = z / c.zoom;
      animateTo({ zoom: z, tx: c.tx * ratio, ty: c.ty * ratio }, 0.55, 'power2.out');
    },
    [animateTo],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomBy(1.35),
      zoomOut: () => zoomBy(1 / 1.35),
      reset,
      focus: (id: MissionId) => focus(id),
    }),
    [focus, reset, zoomBy],
  );

  /* ---------------- sizing ---------------- */
  useLayoutEffect(() => {
    const vp = vpRef.current;
    if (!vp) return;
    const update = () => {
      const vw = Math.max(1, vp.clientWidth);
      const vh = Math.max(1, vp.clientHeight);
      setSize((prev) => (prev.vw === vw && prev.vh === vh ? prev : { vw, vh }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  /* ---------------- react to selection / layout ---------------- */
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const initial = firstRun.current;
    firstRun.current = false;
    if (selectedId) focus(selectedId, initial ? 0 : 1.5);
    else if (initial) {
      cam.current = { zoom: 1, tx: 0, ty: 0 };
      apply();
    } else reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, geo.w, geo.h, geo.vw, geo.vh]);

  // Swift entrance for the map content
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo('.map-img', { scale: 1.14, opacity: 0.4 }, { scale: 1, opacity: 1, duration: 1.8, ease: 'power3.out' });
    }, vpRef);
    return () => ctx.revert();
  }, []);

  /* ---------------- drag + double click ---------------- */
  const drag = useRef({ active: false, sx: 0, sy: 0, tx: 0, ty: 0, moved: 0 });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    if (target.closest('button, a, [data-hud]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const c = cam.current;
    gsap.killTweensOf(c);
    drag.current = { active: true, sx: e.clientX, sy: e.clientY, tx: c.tx, ty: c.ty, moved: 0 };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    d.moved = Math.max(d.moved, Math.hypot(dx, dy));
    const c = cam.current;
    if (c.zoom <= 1.001) return;
    c.tx = d.tx + dx;
    c.ty = d.ty + dy;
    clampCam(c);
    apply();
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (d.moved < 7 && selectedId) onSelect(null);
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    if (target.closest('button, a, [data-hud]')) return;
    const vp = vpRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const sx = e.clientX - rect.left - rect.width / 2;
    const sy = e.clientY - rect.top - rect.height / 2;
    const c = cam.current;
    const z = Math.min(MAX_ZOOM, c.zoom * 1.55);
    const k = z / c.zoom;
    animateTo({ zoom: z, tx: sx - k * (sx - c.tx), ty: sy - k * (sy - c.ty) }, 0.7, 'power2.out');
  };

  /* ---------------- route line ---------------- */
  const route = useMemo(() => {
    if (!selectedMission) return null;
    const hx = HOME.x;
    const hy = HOME.y;
    const mx = selectedMission.map.x;
    const my = selectedMission.map.y;
    const bendX = (hx + mx) / 2 + (my - hy) * 0.14;
    const bendY = (hy + my) / 2 - (mx - hx) * 0.14;
    return {
      points: `${hx},${hy} ${bendX.toFixed(2)},${bendY.toFixed(2)} ${mx},${my}`,
      accent: selectedMission.accent,
    };
  }, [selectedMission]);

  return (
    <div
      ref={vpRef}
      className={cn('absolute inset-0 overflow-hidden bg-[#0d1220]', dragging ? 'cursor-grabbing' : 'cursor-grab')}
      style={{ touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
      role="application"
      aria-label="Interactive aerial map of Vista Bay with four destinations"
    >
      {/* ---------------- map world (transformed by the camera) ---------------- */}
      <div
        ref={worldRef}
        className="absolute origin-center will-change-transform"
        style={{
          left: '50%',
          top: '50%',
          width: geo.w,
          height: geo.h,
          marginLeft: -geo.w / 2,
          marginTop: -geo.h / 2,
        }}
      >
          <img
            src={SITE.map.image}
            alt="Aerial view of Vista Bay — a coastal city with a marina, downtown towers, coral island and pastel districts"
            className="map-img pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
            draggable={false}
          />
          {/* warm sunlight + cool shade grade */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#ffb584]/20 via-transparent to-[#1a1030]/35 mix-blend-soft-light" />
          {/* drifting cloud shadows */}
          <div
            className="pointer-events-none absolute inset-0 opacity-30 mix-blend-multiply"
            style={{
              background:
                'radial-gradient(ellipse 28% 18% at 30% 40%, rgba(10,8,24,0.55), transparent 70%), radial-gradient(ellipse 22% 16% at 72% 62%, rgba(10,8,24,0.5), transparent 70%)',
            }}
          />

          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {route && (
              <>
                <polyline
                  points={route.points}
                  fill="none"
                  stroke={route.accent}
                  strokeOpacity="0.9"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="5 5"
                  vectorEffect="non-scaling-stroke"
                  className="route-line"
                />
                <circle cx={HOME.x} cy={HOME.y} r="1" fill="#f3e7d3" stroke="#f3e7d3" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
              </>
            )}
          </svg>

          {/* district typography */}
          <div className={cn('pointer-events-none absolute inset-0 transition-opacity duration-500', labelsOn ? 'opacity-100' : 'opacity-0')}>
            <span className="t-display absolute left-[26%] top-[9%] -translate-x-1/2 text-[clamp(1.3rem,3vw,3rem)] tracking-[0.18em] text-cream/25">VISTA BAY</span>
            {DISTRICTS.map((d) => (
              <span
                key={d.label}
                className="t-mono-sm absolute -translate-x-1/2 whitespace-nowrap text-cream/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]"
                style={{ left: `${d.x}%`, top: `${d.y}%` }}
              >
                {d.label}
              </span>
            ))}
            <span className="t-mono-sm absolute left-[54%] top-[86.5%] -translate-x-1/2 whitespace-nowrap text-peach/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
              ▲ HOME BASE
            </span>
          </div>

          {/* destination markers */}
          {MISSIONS.map((m) => (
            <Marker key={m.id} mission={m} selected={selectedId === m.id} onSelect={onSelect} />
          ))}
      </div>

      {/* ---------------- vignette ---------------- */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(7,6,10,0.55)_100%)]" />

      {/* ---------------- zoom controls ---------------- */}
      <div
        className={cn(
          'absolute right-4 top-[70px] z-20 flex flex-col gap-px overflow-hidden rounded-md border border-cream/15 bg-ink/70 backdrop-blur-md transition-[right] duration-700 ease-cinema sm:right-6',
          panelOpen && 'md:right-[476px]',
        )}
        data-hud
      >
        {[
          { label: '+', aria: 'Zoom in', fn: () => zoomBy(1.35) },
          { label: '−', aria: 'Zoom out', fn: () => zoomBy(1 / 1.35) },
          { label: '⌖', aria: 'Reset map view', fn: reset },
        ].map((b) => (
          <button
            key={b.aria}
            type="button"
            onClick={b.fn}
            aria-label={b.aria}
            data-cursor={b.aria.toUpperCase()}
            className="grid h-10 w-10 place-items-center font-mono text-base text-cream/85 transition-colors hover:bg-coral hover:text-ink"
          >
            {b.label}
          </button>
        ))}
      </div>

      {/* ---------------- interaction hint ---------------- */}
      <div
        className={cn(
          'pointer-events-none absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 transition-all duration-500 md:block',
          panelOpen ? 'opacity-0' : 'opacity-100',
        )}
        data-hud
      >
        <span className="t-mono-sm text-cream/55">DRAG TO PAN · DOUBLE-CLICK TO ZOOM · PICK A DESTINATION</span>
      </div>

      <style>{`
        @keyframes marker-drop { from { opacity: 0; transform: translate(-50%, -160%) scale(0.6); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
      `}</style>
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/*  Marker                                                                    */
/* -------------------------------------------------------------------------- */
function Marker({
  mission,
  selected,
  onSelect,
}: {
  mission: Mission;
  selected: boolean;
  onSelect: (id: MissionId) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(mission.id);
      }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={`Destination ${mission.number}: ${mission.name} at ${mission.locationLabel}`}
      aria-pressed={selected}
      data-cursor={mission.name}
      className="group absolute z-20 h-12 w-12 -translate-x-1/2 -translate-y-1/2 outline-none"
      style={{
        left: `${mission.map.x}%`,
        top: `${mission.map.y}%`,
        animation: 'marker-drop .6s cubic-bezier(0.16,1,0.3,1) both',
      }}
    >
      {/* outer ring */}
      {!selected && (
        <span
          className="absolute inset-1.5 rounded-full border opacity-70 transition-transform duration-500 group-hover:scale-110"
          style={{ borderColor: `${mission.accent}88` }}
        />
      )}

      {/* core */}
      <span
        className={cn(
          'absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 bg-ink/90 font-mono text-[11px] font-semibold tracking-wider transition-all duration-500',
          selected ? 'h-11 w-11 scale-110' : 'h-8 w-8 group-hover:scale-125 group-focus-visible:scale-125 md:h-9 md:w-9',
        )}
        style={{
          borderColor: mission.accent,
          color: selected ? '#140812' : mission.accent,
          background: selected ? mission.accent : 'rgba(12,8,14,0.9)',
          boxShadow: selected ? `0 0 0 4px ${mission.accent}33` : '0 3px 12px rgba(0,0,0,0.55)',
        }}
      >
        {mission.number}
      </span>

      {/* selection brackets */}
      {selected && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-[74px] w-[74px] -translate-x-1/2 -translate-y-1/2 md:h-[88px] md:w-[88px]" aria-hidden="true" style={{ color: mission.accent }}>
          <span className="absolute inset-0 rounded-full border border-dashed opacity-70" style={{ borderColor: `${mission.accent}80` }} />
          <span className="absolute left-0 top-0 h-3 w-3 border-l-2 border-t-2 border-current" />
          <span className="absolute right-0 top-0 h-3 w-3 border-r-2 border-t-2 border-current" />
          <span className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2 border-current" />
          <span className="absolute bottom-0 right-0 h-3 w-3 border-b-2 border-r-2 border-current" />
        </span>
      )}

      {/* label */}
      <span
        className={cn(
          'pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.2em] transition-all duration-300',
          selected
            ? 'border-transparent bg-ink/90 text-cream opacity-100'
            : 'border-cream/15 bg-ink/80 text-cream/85 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
        )}
        style={selected ? { borderColor: `${mission.accent}88`, color: mission.accent } : undefined}
      >
        {mission.shortName}
      </span>
    </button>
  );
}
