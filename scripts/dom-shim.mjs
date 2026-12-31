// dom-shim.mjs — the smallest DOM that lets app.js run outside a browser.
//
// It exists so the client can be exercised in CI (scripts/smoke-client.mjs) and so the TV frame can
// be rendered to a PNG for art review (scripts/preview-board.mjs). It is not a browser: layout,
// CSS, events and fonts are stubs. Only the 2D canvas is real (@napi-rs/canvas).
import { createCanvas } from '@napi-rs/canvas';

export function installDom(opts = {}) {
  const cfg = {
    mode: opts.mode === 'phone' ? 'phone' : 'tv',
    width: opts.width || (opts.mode === 'phone' ? 390 : 1280),
    height: opts.height || (opts.mode === 'phone' ? 844 : 720),
    // An optional extra query string, so a script can open the client with ?solo=1&level=13.
    query: typeof opts.query === 'string' ? opts.query : '',
  };
  const ctxFor = (cv) => cv.getContext('2d');

  function makeCanvas(w, h) {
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
  const on = (target, type, fn) => {
    if (!listeners.has(target)) listeners.set(target, []);
    listeners.get(target).push([type, fn]);
  };
  function makeEl(tag = 'div', id = '') {
    return {
      tagName: String(tag).toUpperCase(), id, style: {}, dataset: {}, hidden: false,
      textContent: '', innerHTML: '', value: '', className: '', children: [],
      width: cfg.width, height: cfg.height,
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, getAttribute: () => null, removeAttribute() {}, hasAttribute: () => false,
      appendChild(c) { this.children.push(c); return c; }, removeChild() {}, remove() {},
      addEventListener(t, f) { on(this, t, f); }, removeEventListener() {},
      focus() {}, blur() {}, click() {}, closest: () => null,
      querySelector: () => null, querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 0, top: 0, width: cfg.width, height: cfg.height, right: cfg.width, bottom: cfg.height }),
      getContext: function () {
        if (!this.__ctx) this.__ctx = ctxFor(makeCanvas(this.width || cfg.width, this.height || cfg.height));
        return this.__ctx;
      },
      setPointerCapture() {}, releasePointerCapture() {},
      insertAdjacentHTML() {}, cloneNode() { return makeEl(tag); },
    };
  }

  const registry = new Map();
  const document = {
    body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'),
    createElement: (t) => (t === 'canvas' ? makeCanvas(cfg.width, cfg.height) : makeEl(t)),
    createElementNS: (ns, t) => makeEl(t),
    createDocumentFragment: () => makeEl('fragment'),
    getElementById(id) { if (!registry.has(id)) registry.set(id, makeEl('div', id)); return registry.get(id); },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener(t, f) { on(document, t, f); }, removeEventListener() {},
    fonts: { load: async () => [], ready: Promise.resolve() },
    visibilityState: 'visible', hidden: false,
    fullscreenElement: null, exitFullscreen: async () => {},
  };

  const store = () => {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
      clear: () => m.clear(),
    };
  };
  class FakeWS {
    constructor(u) { this.url = u; this.readyState = 1; }
    send() {}
    close() { this.readyState = 3; }
    addEventListener() {}
  }

  const win = {
    innerWidth: cfg.width, innerHeight: cfg.height, devicePixelRatio: 1,
    location: { protocol: 'http:', host: 'localhost:8787', href: 'http://localhost:8787/', search: '?mode=' + cfg.mode + (cfg.query ? '&' + cfg.query : ''), pathname: '/' },
    document,
    navigator: { userAgent: 'node', vibrate: () => {}, maxTouchPoints: 0, clipboard: { writeText: async () => {} } },
    localStorage: store(), sessionStorage: store(),
    addEventListener(t, f) { on(win, t, f); }, removeEventListener() {},
    requestAnimationFrame: (f) => { win.__raf = f; return 1; }, cancelAnimationFrame: () => {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    performance: { now: () => Date.now() },
    WebSocket: FakeWS,
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    AudioContext: undefined, webkitAudioContext: undefined,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    alert() {}, confirm: () => false, prompt: () => null,
    screen: { width: cfg.width, height: cfg.height, orientation: { addEventListener() {} } },
    URLSearchParams, URL, TextEncoder, TextDecoder,
    Image: class {}, Path2D: class { constructor() {} addPath() {} },
    CustomEvent: class {}, Event: class {},
  };
  win.window = win; win.self = win; win.top = win; win.parent = win;

  const globals = {
    document, window: win, location: win.location, localStorage: win.localStorage,
    sessionStorage: win.sessionStorage, requestAnimationFrame: win.requestAnimationFrame,
    matchMedia: win.matchMedia, WebSocket: FakeWS, getComputedStyle: win.getComputedStyle,
    Image: win.Image, Path2D: win.Path2D,
  };
  for (const [k, v] of Object.entries(globals)) globalThis[k] = v;
  Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });

  return { win, document, cfg };
}

// Runs the frame loop by hand for `frames` frames, returning how many actually ran.
export function pumpFrames(win, frames, onError) {
  let ran = 0;
  for (let i = 0; i < frames; i++) {
    const f = win.__raf;
    if (!f) break;
    win.__raf = null;
    try {
      f(1000 + i * 16.7);
      ran++;
    } catch (e) {
      if (onError) onError(e, i);
      break;
    }
  }
  return ran;
}
