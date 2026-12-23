import * as THREE from 'three';
import { MISSIONS, getMission, type MissionId } from '../../data/events';
import { QUALITY, WORLD_SPOTS, type MapQuality } from './layout';
import { buildCity, type CityRuntime } from './city';
import { createMarkers, createRoute, type MarkerSystem, type RouteSystem } from './markers';
import { CameraRig } from './cameraRig';

export interface WorldMapOptions {
  /** Focusable outer element that receives keyboard events. */
  host: HTMLElement;
  /** Element that holds the WebGL canvas. */
  mount: HTMLElement;
  quality: MapQuality;
  reducedMotion: boolean;
  selectedId: MissionId | null;
  filter?: MissionId | null;
  panelOpen?: boolean;
  onSelect: (id: MissionId | null) => void;
  onHover: (id: MissionId | null, point: { x: number; y: number } | null) => void;
  onReady: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

export interface WorldMapController {
  focus: (id: MissionId) => void;
  reset: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setSelected: (id: MissionId | null) => void;
  setFilter: (id: MissionId | null) => void;
  setPanelOpen: (open: boolean) => void;
  setReducedMotion: (value: boolean) => void;
  dispose: () => void;
}

const SIDE_PANEL_INSET = 220; // half of the 440px desktop side panel

/** Upper bound on rendered pixels per quality tier so very large / high-DPI canvases stay affordable. */
const MAX_RENDER_PIXELS: Record<MapQuality, number> = { high: 3_200_000, mid: 2_200_000, low: 1_400_000 };
const MIN_PIXEL_RATIO = 0.65;
/** Interval between shadow-map refreshes while motion is active (seconds). */
const SHADOW_UPDATE_INTERVAL = 0.05;

export function createWorldMap(options: WorldMapOptions): WorldMapController {
  const { host, mount } = options;
  const cfg = QUALITY[options.quality];

  /* ---------------- renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({
    antialias: cfg.antialias,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = cfg.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Shadows are refreshed on a cadence in the frame loop instead of on every draw.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setPixelRatio(1);

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  canvas.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 1.2, 2600);
  const rig = new CameraRig(camera);

  let w = Math.max(1, host.clientWidth || window.innerWidth || 1);
  let h = Math.max(1, host.clientHeight || window.innerHeight || 1);
  /** Device-aware pixel ratio: sharp at native DPR, capped by tier and a pixel budget. */
  const effectivePixelRatio = () => {
    const base = Math.min(window.devicePixelRatio || 1, cfg.pixelRatio);
    const budget = Math.sqrt(MAX_RENDER_PIXELS[options.quality] / Math.max(1, w * h));
    return Math.max(MIN_PIXEL_RATIO, Math.min(base, budget));
  };
  renderer.setPixelRatio(effectivePixelRatio());
  renderer.setSize(w, h, false);
  rig.setViewport(w, h);
  mount.appendChild(canvas);

  let city: CityRuntime | null = null;
  let markers: MarkerSystem | null = null;
  let route: RouteSystem | null = null;
  // TEMP TIMING (removed with the debug hook before delivery)
  const timings: Record<string, number> = {};
  const tAll = performance.now();
  try {
    const tCity = performance.now();
    city = buildCity(renderer, scene, cfg);
    timings.buildCity = +(performance.now() - tCity).toFixed(1);
    const tMarkers = performance.now();
    markers = createMarkers(MISSIONS);
    scene.add(markers.group);
    timings.markers = +(performance.now() - tMarkers).toFixed(1);
  } catch (err) {
    if (canvas.parentElement === mount) mount.removeChild(canvas);
    renderer.dispose();
    throw err;
  }

  let disposed = false;
  let contextLost = false;
  let rafId = 0;
  let readyFired = false;
  let reducedMotion = options.reducedMotion;
  let selectedId: MissionId | null = options.selectedId;
  let filterId: MissionId | null = options.filter ?? null;
  let panelOpen = options.panelOpen ?? false;
  let hoverId: MissionId | null = null;
  let elapsed = 0;
  let lastTime = performance.now();
  let shadowAccum = 0;

  /* ---------------- selection + route ---------------- */
  const applySelectionVisuals = (id: MissionId | null) => {
    markers?.setSelected(id);
    if (route) {
      scene.remove(route.group);
      route.dispose();
      route = null;
    }
    if (id) {
      const mission = getMission(id);
      if (mission) {
        route = createRoute(mission);
        scene.add(route.group);
      }
    }
  };

  const updateInsets = () => {
    if (!panelOpen) {
      rig.setInset(0, 0);
      return;
    }
    if (rig.viewWidth >= 1024) rig.setInset(SIDE_PANEL_INSET, 0);
    else rig.setInset(0, rig.viewHeight * 0.29);
  };

  updateInsets();
  markers?.setFilter(filterId);
  if (selectedId) {
    applySelectionVisuals(selectedId);
    const spot = WORLD_SPOTS[selectedId];
    rig.focus(spot.x, spot.z, true);
  }
  city?.setDistrictLabelsVisible(!rig.narrow);
  rig.snap();

  // Render the first frame immediately so the city is shown even when the tab is
  // in the background and animation frames are paused.
  renderer.shadowMap.needsUpdate = cfg.shadows;
  const tFirst = performance.now();
  renderer.render(scene, camera);
  timings.firstRender = +(performance.now() - tFirst).toFixed(1);
  timings.total = +(performance.now() - tAll).toFixed(1);
  readyFired = true;
  options.onReady();

  /* ---------------- picking + hover ---------------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const pickMarker = (clientX: number, clientY: number): MissionId | null => {
    if (!markers) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(markers.hitMeshes, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData.missionId as MissionId | undefined;
    return id ?? null;
  };

  const setHover = (id: MissionId | null, clientX?: number, clientY?: number) => {
    if (id === hoverId) {
      if (id && clientX !== undefined && clientY !== undefined) {
        options.onHover(id, { x: clientX, y: clientY });
      }
      return;
    }
    hoverId = id;
    markers?.setHover(id);
    options.onHover(id, id && clientX !== undefined && clientY !== undefined ? { x: clientX, y: clientY } : null);
    canvas.style.cursor = id ? 'pointer' : 'grab';
    scheduleFrame();
  };

  /* ---------------- pointer input ---------------- */
  type DragMode = 'orbit' | 'pan' | 'pinch' | 'none';
  const pointers = new Map<number, { x: number; y: number }>();
  let dragMode: DragMode = 'none';
  let lastX = 0;
  let lastY = 0;
  let moved = 0;
  let pinchDist = 1;
  let pinchMidX = 0;
  let pinchMidY = 0;

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button > 2) return;
    host.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType !== 'mouse') setHover(null);
    if (pointers.size === 1) {
      lastX = e.clientX;
      lastY = e.clientY;
      moved = 0;
      const panning = e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || e.shiftKey);
      dragMode = panning ? 'pan' : 'orbit';
      canvas.style.cursor = 'grabbing';
    } else if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      pinchDist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      pinchMidX = (a.x + b.x) / 2;
      pinchMidY = (a.y + b.y) / 2;
      dragMode = 'pinch';
      moved = 99;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse') {
        setHover(pickMarker(e.clientX, e.clientY), e.clientX, e.clientY);
      }
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (dragMode === 'pinch' && pointers.size >= 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      rig.zoom(pinchDist / dist);
      rig.pan(mx - pinchMidX, my - pinchMidY);
      pinchDist = dist;
      pinchMidX = mx;
      pinchMidY = my;
      return;
    }

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.hypot(dx, dy);
    if (dragMode === 'pan') rig.pan(dx, dy);
    else if (dragMode === 'orbit') rig.orbit(dx, dy);
    if (dragMode !== 'none') {
      if (hoverId !== null) setHover(null);
      else if (e.pointerType === 'mouse') canvas.style.cursor = 'grabbing';
      scheduleFrame();
    }
  };

  const onPointerEnd = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (pointers.size === 1) {
      const [p] = Array.from(pointers.values());
      lastX = p.x;
      lastY = p.y;
      dragMode = 'orbit';
      moved = 99;
      return;
    }
    if (pointers.size === 0) {
      const wasTap = dragMode !== 'pinch' && moved < 7 && e.type === 'pointerup';
      const wasOrbit = dragMode === 'orbit';
      dragMode = 'none';
      canvas.style.cursor = hoverId ? 'pointer' : 'grab';
      if (wasTap) {
        const id = pickMarker(e.clientX, e.clientY);
        if (id) {
          if (id !== selectedId) options.onSelect(id);
        } else if (selectedId) {
          options.onSelect(null);
        }
      } else if (wasOrbit && e.pointerType === 'mouse') {
        setHover(pickMarker(e.clientX, e.clientY), e.clientX, e.clientY);
      }
    }
  };

  const onPointerLeave = () => {
    if (pointers.size === 0 && hoverId !== null) setHover(null);
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    rig.zoom(Math.exp(delta * 0.0011));
    scheduleFrame();
  };

  const onContextMenu = (e: Event) => e.preventDefault();

  /* ---------------- keyboard ---------------- */
  const resetView = () => {
    setHover(null);
    rig.goHome(reducedMotion);
    scheduleFrame();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft':
        rig.pan(64, 0);
        break;
      case 'ArrowRight':
        rig.pan(-64, 0);
        break;
      case 'ArrowUp':
        rig.pan(0, 64);
        break;
      case 'ArrowDown':
        rig.pan(0, -64);
        break;
      case '+':
      case '=':
        rig.zoom(0.82);
        break;
      case '-':
      case '_':
        rig.zoom(1.22);
        break;
      case 'q':
      case 'Q':
        rig.orbit(-140, 0);
        break;
      case 'e':
      case 'E':
        rig.orbit(140, 0);
        break;
      case '0':
      case 'Home':
        resetView();
        break;
      default:
        handled = false;
    }
    if (handled) {
      e.preventDefault();
      scheduleFrame();
    }
  };

  /* ---------------- frame loop ---------------- */
  // One rAF loop, owned by the engine. With motion it runs continuously; with reduced
  // motion it renders single frames only when something changes (demand rendering).
  const scheduleFrame = () => {
    if (rafId || disposed || contextLost || document.hidden) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  };

  const frame = (now: number) => {
    rafId = 0;
    if (disposed || contextLost || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const motion = !reducedMotion;
    if (motion) {
      elapsed += dt;
      if (cfg.shadows) {
        shadowAccum += dt;
        if (shadowAccum >= SHADOW_UPDATE_INTERVAL) {
          renderer.shadowMap.needsUpdate = true;
          shadowAccum = 0;
        }
      }
    } else if (cfg.shadows) {
      // Static scene: only react to the change that woke this single frame.
      renderer.shadowMap.needsUpdate = true;
    }
    rig.update(dt, reducedMotion);
    city?.update(dt, motion);
    markers?.update(elapsed, dt, motion, rig.narrow, camera, rig.viewHeight);
    route?.update(dt, motion);
    renderer.render(scene, camera);
    if (!readyFired) {
      readyFired = true;
      options.onReady();
    }
    if (!reducedMotion) scheduleFrame();
  };

  /* ---------------- context loss + visibility ---------------- */
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    options.onContextLost();
  };

  const onContextRestored = () => {
    contextLost = false;
    lastTime = performance.now();
    if (cfg.shadows) renderer.shadowMap.needsUpdate = true;
    options.onContextRestored();
    scheduleFrame();
  };

  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else {
      if (cfg.shadows) renderer.shadowMap.needsUpdate = true;
      scheduleFrame();
    }
  };

  /* ---------------- resize ---------------- */
  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const nw = Math.max(1, host.clientWidth);
    const nh = Math.max(1, host.clientHeight);
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    const nextRatio = effectivePixelRatio();
    if (Math.abs(renderer.getPixelRatio() - nextRatio) > 0.001) renderer.setPixelRatio(nextRatio);
    renderer.setSize(w, h, false);
    rig.setViewport(w, h);
    updateInsets();
    city?.setDistrictLabelsVisible(!rig.narrow);
    if (reducedMotion) rig.snap();
    scheduleFrame();
  });
  resizeObserver.observe(host);

  /* ---------------- listeners ---------------- */
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  host.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', onVisibility);

  scheduleFrame();

  // TEMP DEBUG (removed before delivery)
  (window as unknown as Record<string, unknown>).__worldMapDebug = {
    renderer,
    scene,
    camera,
    rig,
    timings,
    render: () => renderer.render(scene, camera),
    step: (n = 1, dt = 1 / 60) => {
      for (let i = 0; i < n; i++) {
        elapsed += dt;
        rig.update(dt, false);
        city?.update(dt, true);
        markers?.update(elapsed, dt, true, rig.narrow, camera, rig.viewHeight);
        route?.update(dt, true);
      }
      renderer.render(scene, camera);
    },
  };

  return {
    focus(id) {
      const spot = WORLD_SPOTS[id];
      if (spot) {
        rig.focus(spot.x, spot.z, reducedMotion);
        scheduleFrame();
      }
    },
    reset: resetView,
    zoomIn() {
      rig.zoom(0.8);
      scheduleFrame();
    },
    zoomOut() {
      rig.zoom(1.25);
      scheduleFrame();
    },
    setSelected(id) {
      if (id === selectedId) return;
      selectedId = id;
      applySelectionVisuals(id);
      if (id) {
        const spot = WORLD_SPOTS[id];
        if (spot) rig.focus(spot.x, spot.z, reducedMotion);
      } else {
        rig.goHome(reducedMotion);
      }
      scheduleFrame();
    },
    setFilter(id) {
      filterId = id;
      markers?.setFilter(filterId);
      scheduleFrame();
    },
    setPanelOpen(open) {
      if (panelOpen === open) return;
      panelOpen = open;
      updateInsets();
      if (reducedMotion) rig.snap();
      scheduleFrame();
    },
    setReducedMotion(value) {
      if (reducedMotion === value) return;
      reducedMotion = value;
      if (value) rig.snap();
      scheduleFrame();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      rafId = 0;
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      host.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibility);
      if (route) {
        scene.remove(route.group);
        route.dispose();
        route = null;
      }
      if (markers) {
        scene.remove(markers.group);
        markers.dispose();
        markers = null;
      }
      if (city) {
        city.dispose();
        city = null;
      }
      scene.clear();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        /* ignore */
      }
      if (canvas.parentElement === mount) mount.removeChild(canvas);
    },
  };
}
