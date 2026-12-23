import fs from 'node:fs';

/* Temporary diagnosis: startup timings, CPU profile hotspots, reduced-motion demand rendering. */
const PORT = process.argv[2] || '9334';
const BASE = process.argv[3] || 'http://127.0.0.1:4174';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
let seq = 0;
const pending = new Map();
let sessionId = null;
const errors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
};
const send = (method, params = {}, useSession = true) => {
  const id = ++seq;
  const payload = { id, method, params };
  if (useSession && sessionId) payload.sessionId = sessionId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify(payload));
  });
};
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
async function newPage() {
  const target = await send('Target.createTarget', { url: 'about:blank' }, false);
  const attach = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, false);
  sessionId = attach.sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 1000 });
  return target.targetId;
}
async function waitFor(expr, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expr)) return Date.now() - start;
    } catch {
      /* retry */
    }
    await sleep(80);
  }
  return -1;
}
const fps = (ms = 2500) =>
  evaluate(
    `new Promise((res) => { const gaps = []; let last = performance.now(); const start = last; function f(now) { gaps.push(now - last); last = now; if (now - start < ${ms}) requestAnimationFrame(f); else { const d = gaps.slice(2).sort((a, b) => a - b); const sum = d.reduce((a, b) => a + b, 0); res({ fps: +(1000 * d.length / sum).toFixed(1), avgMs: +(sum / d.length).toFixed(2), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(2) }); } } requestAnimationFrame(f); })`,
  );
function summarize(profile, top = 16) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas;
  const samples = profile.samples;
  for (let i = 0; i < samples.length; i++) {
    const n = byId.get(samples[i]);
    if (!n) continue;
    const cf = n.callFrame;
    const key = `${cf.functionName || '(anonymous)'} @ ${(cf.url || '').replace(/^https?:\/\/[^/]+/, '').split('/').pop()}:${cf.lineNumber + 1}`;
    self.set(key, (self.get(key) || 0) + (dt[i] || 0) / 1000);
  }
  return [...self.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, top)
    .map(([fn, ms]) => ({ fn, ms: Math.round(ms) }));
}

const report = {};

/* ---------------- world normal + startup profile ---------------- */
await newPage();
await send('Profiler.start');
const t0 = Date.now();
await send('Page.navigate', { url: BASE + '/world?quality=high' });
const readyMs = await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]') && !!window.__worldMapDebug`);
const readyWall = Date.now() - t0;
const prof = await send('Profiler.stop');
await sleep(1500);
report.world = {
  readyMs,
  readyWall,
  timings: await evaluate(`window.__worldMapDebug?.timings`),
  stats: await evaluate(`(() => { const d = window.__worldMapDebug; const i = d.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length }; })()`),
  fpsIdle: await fps(2500),
  topSelfMs: summarize(prof.profile),
};
const coords = await evaluate(
  `(() => { const d = window.__worldMapDebug; const m = d.scene.getObjectByName('marker-workshops'); const hit = m.children.find(c => c.userData && c.userData.missionId); const V = hit.position.constructor; const v = new V(); hit.getWorldPosition(v); v.project(d.camera); const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height }; })()`,
);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y, button: 'none', pointerType: 'mouse' });
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' });
await sleep(3200);
report.world.panelFps = await fps(2500);
report.world.panelCss = await evaluate(`(() => { const p = document.querySelector('aside[aria-label="Mission briefing"]'); const cs = getComputedStyle(p); const bar = p.querySelector('.btn-ghost')?.closest('.shrink-0'); return { backdrop: cs.backdropFilter, bg: cs.backgroundImage.slice(0, 80), panelBackdrop: getComputedStyle(panel).backdropFilter }; })()`.replace('panel)', 'p)'));
report.world.errors = errors.splice(0);

/* ---------------- world reduced motion (demand rendering) ---------------- */
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.navigate', { url: BASE + '/world?quality=high' });
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]') && !!window.__worldMapDebug`);
await sleep(800);
const rf1 = await evaluate(`window.__worldMapDebug.renderer.info.render.frame`);
await sleep(1500);
const rf2 = await evaluate(`window.__worldMapDebug.renderer.info.render.frame`);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' });
await sleep(600);
const rf3 = await evaluate(`window.__worldMapDebug.renderer.info.render.frame`);
report.worldReduced = {
  idleFrames1_5s: rf2 - rf1,
  framesAfterClick: rf3 - rf2,
  panelHidden: await evaluate(`document.querySelector('aside[aria-label="Mission briefing"]')?.getAttribute('aria-hidden')`),
  errors: errors.splice(0),
};
await send('Emulation.setEmulatedMedia', { features: [] });

/* ---------------- landing startup profile ---------------- */
await newPage();
await send('Profiler.start');
const l0 = Date.now();
await send('Page.navigate', { url: BASE + '/?skipintro=1&quality=high' });
const lready = await waitFor(`!!document.querySelector('.world-canvas canvas')`);
const lwall = Date.now() - l0;
const lprof = await send('Profiler.stop');
await sleep(1600);
report.landing = {
  canvasWaitMs: lready,
  canvasWaitWallMs: lwall,
  fpsIdle: await fps(2500),
  topSelfMs: summarize(lprof.profile),
  stats: await evaluate(`(() => { const c = document.querySelector('.world-canvas canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); return { canvas: [c.width, c.height] }; })()`),
  errors: errors.splice(0),
};

fs.writeFileSync('qa-diag.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
ws.close();
process.exit(0);
