// Client smoke test: no browser here, so this stubs just enough DOM to import app.js, run the
// frame loop by hand and catch runtime errors that only show up once frames are drawn.
//
//   node scripts/smoke-client.mjs          # TV mode (default)
//   MODE=phone node scripts/smoke-client.mjs
//
// It is coarse: it proves the client loads and draws without throwing, not that it looks right.
import { createCanvas } from '@napi-rs/canvas';

const MODE = process.env.MODE === 'phone' ? 'phone' : 'tv';
const ctxFor = (cv) => cv.getContext('2d');
function makeCanvas(w = 1280, h = 720) {
  const cv = createCanvas(w, h);
  cv.style = {};
  cv.width = w; cv.height = h;
  cv.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h, right: w, bottom: h });
  cv.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  cv.setPointerCapture = () => {};
  cv.addEventListener = () => {};
  cv.removeEventListener = () => {};
  cv.appendChild = () => {};
  return cv;
}
const listeners = new Map();
function makeEl(tag = 'div', id = '') {
  const el = {
    tagName: tag.toUpperCase(), id, style: {}, dataset: {}, hidden: false, textContent: '', value: '',
    className: '', children: [], width: 1280, height: 720,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, removeAttribute() {}, hasAttribute: () => false,
    appendChild(c) { this.children.push(c); return c; }, removeChild() {}, remove() {},
    addEventListener(t, f) { (listeners.get(this) || listeners.set(this, []).get(this)).push([t, f]); },
    removeEventListener() {}, focus() {}, blur() {}, click() {}, closest: () => null,
    querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 }),
    getContext: function (k) { return this.__ctx || (this.__ctx = ctxFor(makeCanvas(this.width || 1280, this.height || 720))); },
    setPointerCapture() {}, releasePointerCapture() {},
    insertAdjacentHTML() {}, cloneNode() { return makeEl(tag); },
  };
  return el;
}
const registry = new Map();
const document = {
  body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'),
  createElement: (t) => (t === 'canvas' ? makeCanvas() : makeEl(t)),
  createElementNS: (ns, t) => makeEl(t),
  createDocumentFragment: () => makeEl('fragment'),
  getElementById(id) { if (!registry.has(id)) registry.set(id, makeEl('div', id)); return registry.get(id); },
  querySelector: () => null, querySelectorAll: () => [],
  addEventListener(t, f) { (listeners.get(document) || listeners.set(document, []).get(document)).push([t, f]); },
  removeEventListener() {},
  fonts: { load: async () => [], ready: Promise.resolve() },
  visibilityState: 'visible', hidden: false,
  fullscreenElement: null, exitFullscreen: async () => {}, documentElement2: null,
};
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; };
class FakeWS { constructor(u) { this.url = u; this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); }, 0); } send() {} close() { this.readyState = 3; } addEventListener() {} }

const win = {
  innerWidth: MODE === 'phone' ? 390 : 1280, innerHeight: MODE === 'phone' ? 844 : 720, devicePixelRatio: 1,
  location: { protocol: 'http:', host: 'localhost:8787', href: 'http://localhost:8787/', search: '?mode=' + MODE, pathname: '/' },
  document, navigator: { userAgent: 'node', vibrate: () => {}, maxTouchPoints: 0, clipboard: { writeText: async () => {} } },
  localStorage: store(), sessionStorage: store(),
  addEventListener(t, f) { (listeners.get(win) || listeners.set(win, []).get(win)).push([t, f]); },
  removeEventListener() {},
  requestAnimationFrame: (f) => { win.__raf = f; return 1; }, cancelAnimationFrame: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  performance: { now: () => Date.now() },
  WebSocket: FakeWS, fetch: async () => ({ ok: true, json: async () => ({}) }),
  AudioContext: undefined, webkitAudioContext: undefined,
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  alert() {}, confirm: () => false, prompt: () => null,
  screen: { width: 1280, height: 720, orientation: { addEventListener() {} } },
  URLSearchParams, URL, TextEncoder, TextDecoder, Image: class {}, Path2D: class { constructor() {} addPath() {} },
  CustomEvent: class {}, Event: class {},
};
win.window = win; win.self = win; win.globalThis = win; win.top = win; win.parent = win;

for (const [k, v] of Object.entries(win)) if (!(k in globalThis)) globalThis[k] = v;
globalThis.document = document;
globalThis.window = win;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.location = win.location;
globalThis.localStorage = win.localStorage;
globalThis.sessionStorage = win.sessionStorage;
globalThis.requestAnimationFrame = win.requestAnimationFrame;
globalThis.matchMedia = win.matchMedia;
globalThis.WebSocket = FakeWS;
globalThis.getComputedStyle = win.getComputedStyle;
globalThis.Image = win.Image;
globalThis.Path2D = win.Path2D;

const errors = [];
process.on('uncaughtException', (e) => { errors.push(e); console.error('UNCAUGHT', e.stack); });
setTimeout(() => { console.log('still running; exiting'); process.exit(errors.length ? 1 : 0); }, 4000).unref();
process.on('unhandledRejection', (e) => { errors.push(e); console.error('REJECTION', e && e.message); });

const app = await import('/home/user/Pencil-Eraser/app.js');
// Drive the frame loop by hand: the shim just stores the last requested callback.
let frames = 0;
for (let i = 0; i < 60; i++) {
  const f = win.__raf;
  if (!f) break;
  win.__raf = null;
  try { f(1000 + i * 16.7); frames++; } catch (e) { console.error('FRAME ' + i, e.stack); errors.push(e); break; }
}
console.log('frames run:', frames);
if (win.__pe && win.__pe.start) {
  win.__pe.start(0);
  console.log('level started:', JSON.stringify({ level: win.__pe.level, started: win.__pe.levelStarted }));
  let gf = 0;
  for (let i = 0; i < 90; i++) {
    const f = win.__raf;
    if (!f) break;
    win.__raf = null;
    try { f(3000 + i * 16.7); gf++; } catch (e) { console.error('GAME FRAME ' + i, e.stack); errors.push(e); break; }
  }
  console.log('gameplay frames run:', gf, 'state:', win.gameState && { t: win.gameState.time, ink: win.gameState.ink });
} else console.log('no debug start hook');
console.log('module loaded, exports:', Object.keys(app).length);
console.log('globals set by app:', ['startLevel', 'drawTv', 'render'].filter((k) => typeof win[k] === 'function'));
if (errors.length) { console.log('errors:', errors.length); process.exit(1); }
console.log('smoke ok');
