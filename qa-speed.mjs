import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch('http://127.0.0.1:9334/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
let seq = 0;
const pending = new Map();
let sessionId = null;
let errors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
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
const t0 = Date.now();
const target = await send('Target.createTarget', { url: 'about:blank' }, false);
const attach = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, false);
sessionId = attach.sessionId;
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:5175/world?quality=high' });
for (let i = 0; i < 80; i++) {
  await sleep(250);
  const ready = await evaluate(`!!document.querySelector('canvas') && !document.querySelector('[role=status]')`);
  if (ready) break;
}
console.log('ready after ms', Date.now() - t0);
await sleep(1000);
const f1 = await evaluate(`window.__worldMapDebug?.renderer.info.render.frame`);
await sleep(1500);
const info = await evaluate(`(() => { const d = window.__worldMapDebug; const gl = d?.renderer.getContext(); const ext = gl?.getExtension('WEBGL_debug_renderer_info'); return { frame: d?.renderer.info.render.frame, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a', canvas: (() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height] : null; })() }; })()`);
console.log('frames in 1.5s', (info.frame ?? 0) - (f1 ?? 0), JSON.stringify(info));
const s0 = Date.now();
const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
fs.writeFileSync('showcase/_speed-test.png', Buffer.from(shot.data, 'base64'));
console.log('screenshot ms', Date.now() - s0, 'bytes', shot.data.length);
console.log('errors', JSON.stringify(errors));
ws.close();
process.exit(0);
