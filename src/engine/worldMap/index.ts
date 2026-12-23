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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.pixelRatio));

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
  renderer.setSize(w, h, false);
  rig.setViewport(w, h);
  mount.appendChild(canvas);

  let city: CityRuntime | null = null;
  let markers: MarkerSystem | null = null;
  let route: RouteSystem | null = null;
  try {
    city = buildCity(renderer, scene, cfg);
    markers = createMarkers(MISSIONS);
    scene.add(markers.group);
  } catch (err) {
    if (canvas.parentElement === mount) mount.removeChild(canvas);
    renderer.dispose();
    throw err;
  }

  let disposed = false;
  let running = false;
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
  renderer.render(scene, camera);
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
  };

  const onContextMenu = (e: Event) => e.preventDefault();

  /* ---------------- keyboard ---------------- */
  const resetView = () => {
    setHover(null);
    rig.goHome(reducedMotion);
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
    if (handled) e.preventDefault();
  };

  /* ---------------- frame loop ---------------- */
  const frame = (now: number) => {
    if (!running || disposed) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const motion = !reducedMotion;
    if (motion) elapsed += dt;
    rig.update(dt, reducedMotion);
    city?.update(dt, motion);
    markers?.update(elapsed, dt, motion, rig.narrow, camera, rig.viewHeight);
    route?.update(dt, motion);
    renderer.render(scene, camera);
    if (!readyFired) {
      readyFired = true;
      options.onReady();
    }
  };

  const startLoop = () => {
    if (running || disposed || contextLost) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  };

  const stopLoop = () => {
    running = false;
    cancelAnimationFrame(rafId);
  };

  /* ---------------- context loss + visibility ---------------- */
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    stopLoop();
    options.onContextLost();
  };

  const onContextRestored = () => {
    contextLost = false;
    lastTime = performance.now();
    options.onContextRestored();
    startLoop();
  };

  const onVisibility = () => {
    if (document.hidden) {
      stopLoop();
    } else if (!contextLost && !disposed) {
      lastTime = performance.now();
      startLoop();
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
    renderer.setSize(w, h, false);
    rig.setViewport(w, h);
    updateInsets();
    city?.setDistrictLabelsVisible(!rig.narrow);
    if (reducedMotion) rig.snap();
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

  if (!document.hidden) startLoop();

  // TEMP DEBUG (removed before delivery)
  (window as unknown as Record<string, unknown>).__worldMapDebug = {
    renderer,
    scene,
    camera,
    rig,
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
      if (spot) rig.focus(spot.x, spot.z, reducedMotion);
    },
    reset: resetView,
    zoomIn() {
      rig.zoom(0.8);
    },
    zoomOut() {
      rig.zoom(1.25);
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
    },
    setFilter(id) {
      filterId = id;
      markers?.setFilter(filterId);
    },
    setPanelOpen(open) {
      panelOpen = open;
      updateInsets();
      if (reducedMotion) rig.snap();
    },
    setReducedMotion(value) {
      reducedMotion = value;
      if (value) rig.snap();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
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
