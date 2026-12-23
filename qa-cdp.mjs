import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://127.0.0.1:5175';
const OUT = path.resolve(process.argv[2] || 'showcase');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wsUrl = (await (await fetch('http://127.0.0.1:9333/json/version')).json()).webSocketDebuggerUrl;
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});

let seq = 0;
const pending = new Map();
const errors = [];
const warnings = [];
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

async function waitFor(expression, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return true;
    } catch {
      /* retry */
    }
    await sleep(200);
  }
  return false;
}

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
  console.log('SHOT', name);
}

async function setViewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
}

async function navigate(url, wait = 2200) {
  await send('Page.navigate', { url: BASE + url });
  await sleep(wait);
}

async function clickText(text) {
  return evaluate(
    `(() => { const b = [...document.querySelectorAll('button')].find(x => x.innerText.replace(/\\s+/g, ' ').trim().toUpperCase() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`,
  );
}

async function pressEscape() {
  const base = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

const target = await send('Target.createTarget', { url: 'about:blank' }, false);
const attach = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, false);
sessionId = attach.sessionId;
await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');

const report = {};

/* ---------------- desktop 1440 x 900 ---------------- */
await setViewport(1440, 900, false);
await navigate('/world?quality=high', 700);
await evaluate(
  `localStorage.setItem('datavista.demo.session.v1', JSON.stringify({demo:true,email:'demo@datavista.dev',name:'Demo',teamName:'Solo Crew',teamSize:1,method:'signin',startedAt:new Date().toISOString(),accepted:['speakers']})); localStorage.setItem('datavista.demo.profile.v1', JSON.stringify({email:'demo@datavista.dev',name:'Demo',teamName:'Solo Crew',teamSize:1})); true`,
);
await send('Page.reload');
await sleep(1200);
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 12000);
await sleep(1800);
report.desktop = await evaluate(
  `(() => { const c = document.querySelector('canvas'); const d = window.__worldMapDebug; return { viewport: [innerWidth, innerHeight], canvas: c ? [c.width, c.height, c.clientWidth, c.clientHeight] : null, frame: d?.renderer.info.render.frame, rig: d ? [d.rig.viewWidth, d.rig.viewHeight, +d.rig.current.radius.toFixed(0), d.rig.current.target.toArray().map(n => +n.toFixed(1))] : null, fov: d?.camera.fov, header: document.querySelector('header')?.innerText.replace(/\\s+/g, ' '), overflowX: document.documentElement.scrollWidth - innerWidth }; })()`,
);
await shot('world-3d-desktop-1440.png');

/* hover marker */
const coords = await evaluate(
  `(() => { const d = window.__worldMapDebug; const m = d.scene.getObjectByName('marker-workshops'); const hit = m.children.find(c => c.userData && c.userData.missionId); const V = hit.position.constructor; const v = new V(); hit.getWorldPosition(v); v.project(d.camera); const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height }; })()`,
);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y, button: 'none', pointerType: 'mouse' });
await sleep(800);
report.hover = await evaluate(
  `(() => { const t = document.querySelector('.wm-tooltip'); return { tooltip: t ? t.innerText.replace(/\\s+/g, ' ').trim() : null, cursor: document.querySelector('canvas')?.style.cursor }; })()`,
);
await shot('world-3d-hover-1440.png');

/* click marker -> focus + panel + route */
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' });
await sleep(2800);
report.briefing = await evaluate(
  `(() => { const d = window.__worldMapDebug; const p = document.querySelector('aside[aria-label="Mission briefing"]'); const b = p.getBoundingClientRect(); return { url: location.pathname + location.search, panel: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], title: p.querySelector('h2')?.textContent, venue: p.querySelector('.t-condensed')?.textContent, art: p.querySelector('img')?.getAttribute('src'), artOpacity: p.querySelector('img') ? getComputedStyle(p.querySelector('img')).opacity : null, target: d.rig.current.target.toArray().map(n => +n.toFixed(1)), radius: +d.rig.current.radius.toFixed(0), inset: { right: +d.rig.inset.right.toFixed(0), bottom: +d.rig.inset.bottom.toFixed(0) }, routes: d.scene.children.filter(x => x.name && x.name.startsWith('city-route')).map(x => x.name), tooltip: !!document.querySelector('.wm-tooltip') }; })()`,
);
await shot('world-3d-briefing-1440.png');

/* save event */
await evaluate(`document.querySelector('aside[aria-label="Mission briefing"] button[data-cursor="REGISTER"]')?.click(); true`);
await sleep(700);
report.save = await evaluate(
  `(() => { const p = document.querySelector('aside[aria-label="Mission briefing"]'); const ls = JSON.parse(localStorage.getItem('datavista.demo.session.v1')); return { accepted: ls.accepted, button: [...p.querySelectorAll('button')].map(b => b.innerText.replace(/\\s+/g, ' ').trim()).filter(Boolean), toast: document.querySelector('[aria-live="polite"]')?.innerText.replace(/\\s+/g, ' ').trim() }; })()`,
);

/* category filter */
await clickText('HACKATHONS');
await sleep(1400);
report.filter = await evaluate(
  `(() => { const d = window.__worldMapDebug; const chip = [...document.querySelectorAll('button')].find(b => b.innerText.trim().toUpperCase() === 'HACKATHONS' && b.getAttribute('aria-pressed') !== null); const p = document.querySelector('aside[aria-label="Mission briefing"]'); return { pressed: chip?.getAttribute('aria-pressed'), panelHidden: p?.getAttribute('aria-hidden'), url: location.pathname + location.search, routes: d.scene.children.filter(x => x.name && x.name.startsWith('city-route')).length }; })()`,
);
await shot('world-3d-filter-1440.png');

/* reset filter, open directory, select second event */
await clickText('ALL EVENTS');
await sleep(500);
await clickText('EVENT LIST');
await sleep(1000);
report.directory = await evaluate(
  `(() => { const a = document.querySelector('#event-directory'); const b = a.getBoundingClientRect(); return { hidden: a.getAttribute('aria-hidden'), inert: a.inert, rows: a.querySelectorAll('button[aria-label^="Open briefing"]').length, rect: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], dockVisibility: getComputedStyle([...document.querySelectorAll('[aria-label="Filter destinations by category"]')][0].parentElement.parentElement).visibility }; })()`,
);
await shot('world-3d-directory-1440.png');
await evaluate(`document.querySelector('#event-directory button[aria-label*="Skyline Amphitheatre"]')?.click(); true`);
await sleep(2800);
report.secondSelection = await evaluate(
  `(() => { const d = window.__worldMapDebug; const p = document.querySelector('aside[aria-label="Mission briefing"]'); return { url: location.pathname + location.search, title: p.querySelector('h2')?.textContent, routes: d.scene.children.filter(x => x.name && x.name.startsWith('city-route')).map(x => x.name), target: d.rig.current.target.toArray().map(n => +n.toFixed(1)) }; })()`,
);
await pressEscape();
await sleep(1800);
report.escape = await evaluate(
  `(() => { const d = window.__worldMapDebug; const p = document.querySelector('aside[aria-label="Mission briefing"]'); return { url: location.pathname + location.search, panelHidden: p?.getAttribute('aria-hidden'), routes: d.scene.children.filter(x => x.name && x.name.startsWith('city-route')).length, radius: +d.rig.current.radius.toFixed(0), target: d.rig.current.target.toArray().map(n => +n.toFixed(0)) }; })()`,
);

/* ---------------- tablet 820 x 1180 ---------------- */
await setViewport(820, 1180, false);
await navigate('/world?quality=high', 1200);
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 12000);
await sleep(2000);
report.tablet = await evaluate(
  `(() => { const d = window.__worldMapDebug; const r = (el) => el ? (() => { const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })() : null; return { viewport: [innerWidth, innerHeight], rig: d ? [d.rig.viewWidth, d.rig.viewHeight, d.rig.narrow, +d.rig.current.radius.toFixed(0)] : null, fov: d?.camera.fov, overflowX: document.documentElement.scrollWidth - innerWidth, headerKids: [...document.querySelectorAll('header > *')].map(r), zoom: r([...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Zoom in')?.parentElement), dock: r([...document.querySelectorAll('[aria-label="Filter destinations by category"]')][0]?.parentElement?.parentElement) }; })()`,
);
await shot('world-3d-tablet-820.png');
await clickText('EVENT LIST');
await sleep(900);
await evaluate(`document.querySelector('#event-directory button[aria-label*="Skyline Amphitheatre"]')?.click(); true`);
await sleep(2800);
report.tabletPanel = await evaluate(
  `(() => { const d = window.__worldMapDebug; const p = document.querySelector('aside[aria-label="Mission briefing"]'); const b = p.getBoundingClientRect(); const m = d.scene.getObjectByName('marker-speakers'); const hit = m.children.find(c => c.userData && c.userData.missionId); const V = hit.position.constructor; const v = new V(); hit.getWorldPosition(v); v.project(d.camera); const c = document.querySelector('canvas'); const cr = c.getBoundingClientRect(); return { panel: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], inset: { right: +d.rig.inset.right.toFixed(0), bottom: +d.rig.inset.bottom.toFixed(0) }, markerScreen: [Math.round(cr.left + (v.x * 0.5 + 0.5) * cr.width), Math.round(cr.top + (-v.y * 0.5 + 0.5) * cr.height)], overflowX: document.documentElement.scrollWidth - innerWidth }; })()`,
);
await shot('world-3d-tablet-panel-820.png');

/* ---------------- mobile 390 x 844 ---------------- */
await setViewport(390, 844, true);
await navigate('/world?quality=high', 1200);
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 12000);
await sleep(2000);
report.mobile = await evaluate(
  `(() => { const d = window.__worldMapDebug; const r = (el) => el ? (() => { const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })() : null; const group = document.querySelector('[aria-label="Filter destinations by category"]'); const listBtn = [...document.querySelectorAll('button')].find(b => b.innerText.trim().toUpperCase() === 'LIST'); return { viewport: [innerWidth, innerHeight], rig: d ? [d.rig.viewWidth, d.rig.viewHeight, d.rig.narrow, +d.rig.current.radius.toFixed(0)] : null, fov: d?.camera.fov, overflowX: document.documentElement.scrollWidth - innerWidth, headerKids: [...document.querySelectorAll('header > *')].map(r), group: r(group), groupScroll: group ? [group.clientWidth, group.scrollWidth] : null, listBtn: r(listBtn), zoom: r([...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Zoom in')?.parentElement) }; })()`,
);
await shot('world-3d-mobile-390.png');
await clickText('LIST');
await sleep(900);
await shot('world-3d-mobile-list-390.png');
await evaluate(`document.querySelector('#event-directory button[aria-label*="Skyline Amphitheatre"]')?.click(); true`);
await sleep(2800);
report.mobilePanel = await evaluate(
  `(() => { const d = window.__worldMapDebug; const p = document.querySelector('aside[aria-label="Mission briefing"]'); const b = p.getBoundingClientRect(); const m = d.scene.getObjectByName('marker-speakers'); const hit = m.children.find(c => c.userData && c.userData.missionId); const V = hit.position.constructor; const v = new V(); hit.getWorldPosition(v); v.project(d.camera); const c = document.querySelector('canvas'); const cr = c.getBoundingClientRect(); return { panel: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)], inset: { right: +d.rig.inset.right.toFixed(0), bottom: +d.rig.inset.bottom.toFixed(0) }, markerScreen: [Math.round(cr.left + (v.x * 0.5 + 0.5) * cr.width), Math.round(cr.top + (-v.y * 0.5 + 0.5) * cr.height)], zoom: (() => { const z = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Zoom in')?.parentElement; if (!z) return null; const q = z.getBoundingClientRect(); return [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)]; })(), overflowX: document.documentElement.scrollWidth - innerWidth }; })()`,
);
await shot('world-3d-mobile-panel-390.png');

/* ---------------- fallback + low quality ---------------- */
await setViewport(1440, 900, false);
await navigate('/world?fallback=1', 2600);
report.fallback = await evaluate(
  `(() => { const notice = [...document.querySelectorAll('div')].find(d => d.textContent && d.textContent.includes('showing 2D city map')); return { canvas: document.querySelectorAll('canvas').length, markerButtons: document.querySelectorAll('button[aria-label^="Open briefing"], button[aria-label*="The Marina Garage"]').length, bodyHasMap: document.body.innerText.includes('VISTA BAY'), notice: notice ? notice.innerText.trim() : null }; })()`,
);
await shot('world-3d-fallback.png');
await navigate('/world?quality=low', 3000);
await waitFor(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`, 12000);
await sleep(1200);
report.low = await evaluate(
  `(() => { const d = window.__worldMapDebug; const c = document.querySelector('canvas'); return { canvas: c ? [c.width, c.height] : null, shadows: d?.renderer.shadowMap.enabled, frame: d?.renderer.info.render.frame, calls: d?.renderer.info.render.calls }; })()`,
);

/* ---------------- landing + access regression ---------------- */
await navigate('/', 4500);
report.landing = await evaluate(
  `(() => ({ path: location.pathname, title: document.title, hasCanvas: document.querySelectorAll('canvas').length, text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160) }))()`,
);
await navigate('/access', 2400);
report.access = await evaluate(
  `(() => ({ path: location.pathname, hasEmail: !!document.querySelector('#si-email'), hasSubmit: !!document.querySelector('button[type="submit"]'), hasAutofill: !!document.querySelector('button[data-cursor="FILL"]') }))()`,
);
await evaluate(`document.querySelector('button[data-cursor="FILL"]')?.click(); true`);
await sleep(400);
await evaluate(`document.querySelector('button[type="submit"]')?.click(); true`);
await sleep(3200);
report.signIn = await evaluate(
  `(() => ({ path: location.pathname + location.search, hasWorldCanvas: !!document.querySelector('canvas'), hasDock: !!document.querySelector('[aria-label="Filter destinations by category"]'), profile: document.querySelector('header')?.innerText.replace(/\\s+/g, ' ') }))()`,
);

report.errors = errors;
report.warnings = warnings.filter((w) => !w.includes('React Router Future Flag'));
console.log('REPORT ' + JSON.stringify(report, null, 2));
ws.close();
process.exit(0);
