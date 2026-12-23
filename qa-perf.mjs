import fs from 'node:fs';
import path from 'node:path';

/* Repeatable performance + visual reference harness (temporary QA file).
   Usage: node qa-perf.mjs <cdpPort> <baseUrl> <outDir> <label> */
const PORT = process.argv[2] || '9334';
const BASE = process.argv[3] || 'http://127.0.0.1:4173';
const OUT = path.resolve(process.argv[4] || 'qa-before');
const LABEL = process.argv[5] || 'before';
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
let seq = 0;
const pending = new Map();
const errors = [];
const warnings = [];
const failedRequests = [];
let sessionId = null;

ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    errors.push('EXCEPTION: ' + (d.exception?.description || d.text));
  }
  if (msg.method === 'Runtime.consoleAPICalled') {
    const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (msg.params.type === 'error') errors.push('CONSOLE ERROR: ' + text);
    else if (msg.params.type === 'warning') warnings.push(text);
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    errors.push('LOG ERROR: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
  }
  if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) {
    failedRequests.push(msg.params.errorText + ' ' + (msg.params.type || ''));
  }
};

function send(method, params = {}, useSession = true) {
  const id = ++seq;
  const payload = { id, method, params };
  if (useSession && sessionId) payload.sessionId = sessionId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify(payload));
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
}

async function waitFor(expression, timeout = 30000, step = 100) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return Date.now() - start;
    } catch {
      /* retry */
    }
    await sleep(step);
  }
  return -1;
}

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
}

async function setViewport(width, height, mobile = false, dpr = 1) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile, screenWidth: width, screenHeight: height });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
}

async function navigate(url) {
  const t0 = Date.now();
  await send('Page.navigate', { url: BASE + url });
  // Page.navigate resolves after commit; wait for load event.
  const start = Date.now();
  while (Date.now() - start < 20000) {
    try {
      if ((await evaluate('document.readyState')) === 'complete') break;
    } catch {
      /* navigation in progress */
    }
    await sleep(60);
  }
  return Date.now() - t0;
}

async function fps(ms = 2500) {
  return evaluate(
    `new Promise((res) => { const gaps = []; let last = performance.now(); const start = last; function f(now) { gaps.push(now - last); last = now; if (now - start < ${ms}) requestAnimationFrame(f); else { const d = gaps.slice(2).sort((a,b) => a-b); const sum = d.reduce((a,b) => a+b, 0); res({ frames: d.length, fps: +(1000 * d.length / sum).toFixed(1), avgMs: +(sum / d.length).toFixed(2), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(2), maxMs: +d[d.length - 1].toFixed(2) }); } } requestAnimationFrame(f); })`,
  );
}

async function scrollFps(ms = 2200) {
  // Drive native scroll every frame (ScrollTrigger + Lenis update) and sample frame pacing.
  return evaluate(
    `new Promise((res) => { window.scrollTo(0, 0); const gaps = []; let last = performance.now(); const start = last; const max = document.documentElement.scrollHeight - innerHeight; function f(now) { const t = Math.min(1, (now - start) / ${ms}); window.scrollTo(0, Math.round(max * 0.3 * t)); gaps.push(now - last); last = now; if (now - start < ${ms}) requestAnimationFrame(f); else { const d = gaps.slice(2).sort((a,b) => a-b); const sum = d.reduce((a,b) => a+b, 0); res({ frames: d.length, fps: +(1000 * d.length / sum).toFixed(1), avgMs: +(sum / d.length).toFixed(2), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(2), maxMs: +d[d.length - 1].toFixed(2) }); } } requestAnimationFrame(f); })`,
  );
}

async function pageMetrics() {
  return evaluate(
    `(() => { const nav = performance.getEntriesByType('navigation')[0]; const res = performance.getEntriesByType('resource'); const js = res.filter(r => /\\.js(\\?|$)/.test(r.name)); const sum = (a, k) => a.reduce((s, r) => s + (r[k] || 0), 0); const perf = window.__perf || { long: [], cls: 0 }; return { path: location.pathname + location.search, ttfbMs: nav ? Math.round(nav.responseStart) : null, dclMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null, loadMs: nav ? Math.round(nav.loadEventEnd || nav.loadEventStart) : null, requests: res.length, jsRequests: js.length, jsTransferKB: +(sum(js, 'transferSize') / 1024).toFixed(1), jsDecodedKB: +(sum(js, 'decodedBodySize') / 1024).toFixed(1), totalTransferKB: +(sum(res, 'transferSize') / 1024).toFixed(1), longTasks: perf.long.length, longTaskMs: perf.long.reduce((s, l) => s + l.dur, 0), longestTaskMs: perf.long.reduce((m, l) => Math.max(m, l.dur), 0), longTaskList: perf.long.slice(0, 12), cls: +perf.cls.toFixed(4), heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; })()`,
  );
}

async function clickText(text) {
  return evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].find(x => x.innerText.replace(/\\s+/g, ' ').trim().toUpperCase() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`,
  );
}

async function mapStats() {
  return evaluate(
    `(() => { const d = window.__worldMapDebug; if (!d) return null; const c = document.querySelector('canvas'); const gl = d.renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); const info = d.renderer.info; return { gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a', canvas: c ? [c.width, c.height, c.clientWidth, c.clientHeight] : null, dpr: +devicePixelRatio.toFixed(2), pixelRatio: +d.renderer.getPixelRatio().toFixed(3), calls: info.render.calls, triangles: info.render.triangles, points: info.render.points, lines: info.render.lines, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs ? info.programs.length : null, shadowAuto: d.renderer.shadowMap.autoUpdate, shadowEnabled: d.renderer.shadowMap.enabled, frame: info.render.frame }; })()`,
  );
}

const target = await send('Target.createTarget', { url: 'about:blank' }, false);
const attach = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, false);
sessionId = attach.sessionId;
await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Performance.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__perf = { long: [], cls: 0 };
    try { new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__perf.long.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
    try { new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}`,
});

const report = { label: LABEL, base: BASE, timestamp: new Date().toISOString(), notes: [] };

/* ============================ DESKTOP 1440x900 ============================ */
await setViewport(1440, 900, false, 1);

/* ---- landing ---- */
await navigate('/?skipintro=1&quality=high');
const canvasWait = await waitFor(`!!document.querySelector('.world-canvas canvas')`, 15000, 100);
await sleep(1400);
report.landing = {
  ...(await pageMetrics()),
  canvasWaitMs: canvasWait,
  canvas: await evaluate(`(() => { const c = document.querySelector('.world-canvas canvas'); return c ? [c.width, c.height] : null; })()`),
  fpsIdle: await fps(2500),
};
await shot('landing-hero-1440.png');
report.landing.fpsScroll = await scrollFps(2200);
await sleep(1200);
await evaluate(`(() => { const el = document.querySelector('#missions'); window.scrollTo(0, el.offsetTop + 8); return true; })()`);
await sleep(1800);
await shot('landing-scroll-1440.png');
report.landing.memory = await send('Runtime.getHeapUsage');
report.landing.domNodes = await evaluate(`document.getElementsByTagName('*').length`);

/* ---- access: sign in + register ---- */
await navigate('/access');
await sleep(1600);
report.access = { ...(await pageMetrics()) };
await shot('access-signin-1440.png');
await clickText('CREATE ACCOUNT');
await sleep(700);
await shot('access-register-1440.png');
report.access.registerFields = await evaluate(`document.querySelectorAll('#reg-name, #reg-email, #reg-password, #reg-confirm, #reg-team').length`);

/* ---- world map (desktop, high tier) ---- */
const worldNav = await navigate('/world?quality=high');
const worldReadyPoll = await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 20000, 80);
await sleep(1600);
report.worldDesktop = {
  ...(await pageMetrics()),
  navWallMs: worldNav,
  readyPollMs: worldReadyPoll,
  stats: await mapStats(),
  fpsIdle: await fps(2800),
};
await shot('world-home-1440.png');

/* hover + click marker through pointer input */
const coords = await evaluate(
  `(() => { const d = window.__worldMapDebug; const m = d.scene.getObjectByName('marker-workshops'); const hit = m.children.find(c => c.userData && c.userData.missionId); const V = hit.position.constructor; const v = new V(); hit.getWorldPosition(v); v.project(d.camera); const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height }; })()`,
);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y, button: 'none', pointerType: 'mouse' });
await sleep(500);
const clickT0 = Date.now();
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' });
const panelOpenMs = await waitFor(`document.querySelector('aside[aria-label="Mission briefing"]')?.getAttribute('aria-hidden') === 'false'`, 5000, 30);
report.worldDesktop.select = {
  panelOpenMs: Date.now() - clickT0,
  panelOpenPollMs: panelOpenMs,
  fpsCameraMove: await fps(2500),
};
await sleep(1200);
report.worldDesktop.panelOpen = {
  fps: await fps(2500),
  stats: await mapStats(),
  panel: await evaluate(`(() => { const b = document.querySelector('aside[aria-label="Mission briefing"]').getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })()`),
  route: await evaluate(`(() => { const d = window.__worldMapDebug; return d.scene.children.filter(x => x.name && x.name.startsWith('city-route')).map(x => x.name); })()`),
};
await shot('world-panel-1440.png');

/* event directory */
await clickText('EVENT LIST');
await sleep(900);
report.worldDesktop.directory = await evaluate(
  `(() => { const a = document.querySelector('#event-directory'); const b = a.getBoundingClientRect(); return { hidden: a.getAttribute('aria-hidden'), rows: a.querySelectorAll('button[aria-label^="Open briefing"]').length, rect: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }; })()`,
);
await shot('world-directory-1440.png');
await evaluate(`document.querySelector('#event-directory button[aria-label^="Close event list"]')?.click(); true`);
await sleep(700);

/* measure return to landing -> re-enter world (memory lifecycle) */
await evaluate(`window.scrollTo(0,0); true`);
await navigate('/');
await sleep(3000);
await navigate('/world?quality=high');
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 20000, 80);
await sleep(1500);
report.worldDesktop.reenter = { stats: await mapStats(), memory: await send('Runtime.getHeapUsage') };

/* ============================ TABLET 820x1180 ============================ */
await setViewport(820, 1180, false, 1);
await navigate('/world?quality=high');
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 20000, 80);
await sleep(1500);
report.worldTablet = {
  viewport: [820, 1180],
  ...(await pageMetrics()),
  stats: await mapStats(),
  fpsIdle: await fps(2500),
  layout: await evaluate(`(() => { const g = document.querySelector('[aria-label="Filter destinations by category"]'); const d = g?.parentElement?.parentElement?.getBoundingClientRect(); const zoom = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Zoom in')?.parentElement?.getBoundingClientRect(); return { overflowX: document.documentElement.scrollWidth - innerWidth, dock: d ? [Math.round(d.x), Math.round(d.y), Math.round(d.width), Math.round(d.height)] : null, zoom: zoom ? [Math.round(zoom.x), Math.round(zoom.y), Math.round(zoom.width), Math.round(zoom.height)] : null }; })()`),
};
await shot('world-tablet-820.png');

/* ============================ MOBILE 390x844 ============================ */
await setViewport(390, 844, true, 1);
await navigate('/world?quality=high');
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 20000, 80);
await sleep(1500);
report.worldMobile = {
  viewport: [390, 844],
  ...(await pageMetrics()),
  stats: await mapStats(),
  fpsIdle: await fps(2500),
  layout: await evaluate(`(() => { const g = document.querySelector('[aria-label="Filter destinations by category"]'); return { overflowX: document.documentElement.scrollWidth - innerWidth, dockScroll: g ? [g.clientWidth, g.scrollWidth] : null }; })()`),
};
await shot('world-mobile-390.png');
await clickText('LIST');
await sleep(800);
await clickText('HACKATHONS');
await sleep(200);
await shot('world-mobile-list-390.png');

/* ============================ DPR 2 (high-DPI) ============================ */
await setViewport(1440, 900, false, 2);
await navigate('/world?quality=high');
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 20000, 80);
await sleep(1500);
report.worldDpr2 = { stats: await mapStats(), fpsIdle: await fps(2500) };

/* ============================ fallback 2D check ============================ */
await setViewport(1440, 900, false, 1);
await navigate('/world?fallback=1');
await sleep(1800);
report.fallback = await evaluate(`(() => ({ canvases: document.querySelectorAll('canvas').length, hasDirectoryButton: !!document.querySelector('#event-directory') }))()`);

report.errors = errors;
report.warnings = warnings.filter((w) => !w.includes('React Router Future Flag'));
report.failedRequests = failedRequests;
fs.writeFileSync(`qa-perf-${LABEL}.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
process.exit(0);
