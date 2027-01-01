// film.js — the picture is a print of a 1930s reel (Midnight Reel build spec §2.2).
//
// Everything here is cached once and composited flat: three 256×256 seeded grain tiles cycled at
// 12 fps at alpha 0.06, one cached vignette whose edge reaches 0.35, gate weave of ±1.2 px and
// ±0.8 px, up to two dust specks or scratches a second at 80 ms each, and a cream flicker of
// 0.015 + 0.015·sin(23t). Reduced motion turns the weave, the flicker, the dust and the grain
// cycling all off, and leaves a single still grain tile at half strength so the print still reads
// as a print.
//
// No unseeded randomness: the grain, the dust and the vignette all come from one generator.
import { MIDNIGHT } from './theme.js';
import { makeCanvas } from './canvas-factory.js';

export const FILM = Object.freeze({
  grainSize: 256,
  grainTiles: 3,
  grainAlpha: 0.06,
  grainFps: 12,
  vignetteEdge: 0.35,
  weaveX: 1.2,
  weaveY: 0.8,
  weaveFreqX: 7.1,
  weaveFreqY: 5.3,
  dustPerSecond: 2,
  dustLife: 0.08,
  flickerBase: 0.015,
  flickerSwing: 0.015,
  flickerFreq: 23,
});

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ seeded noise */
// mulberry32: deterministic, tiny, and the only source of "randomness" in the film pass.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grain = null;      // { tiles: [canvas, canvas, canvas] }
const patternCache = new WeakMap();   // ctx -> [CanvasPattern, ...]
let vignette = null;   // { key, canvas }
let overlay = null;    // { key, canvas }: grain + vignette baked for one grain frame

// Three grain tiles, built once from one seed. Each is a transparent 256×256 of salt-and-pepper
// specks: white pinpricks and ink mottle, never a per-frame gradient.
function buildGrain() {
  const size = FILM.grainSize;
  const tiles = [];

  for (let i = 0; i < FILM.grainTiles; i++) {
    const cv = makeCanvas(size, size);
    if (!cv) return null;
    const c = cv.getContext('2d');
    const img = c.createImageData(size, size);
    const rand = seeded(0x9e3779b9 ^ (i * 0x85ebca6b));
    const data = img.data;
    for (let p = 0; p < size * size; p++) {
      const roll = rand();
      const at = p * 4;
      if (roll < 0.06) {
        // A bright speck of dust on the negative.
        data[at] = 255; data[at + 1] = 249; data[at + 2] = 236; data[at + 3] = 150 + Math.floor(rand() * 105);
      } else if (roll < 0.13) {
        // A dark grain of the emulsion.
        data[at] = 27; data[at + 1] = 20; data[at + 2] = 16; data[at + 3] = 60 + Math.floor(rand() * 80);
      }
    }
    c.putImageData(img, 0, 0);
    tiles.push(cv);
  }
  return { tiles };
}

// One cached radial vignette at the canvas size. Rebuilt only when the size changes.
function buildVignette(w, h) {
  const cv = makeCanvas(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)));
  if (!cv) return null;
  const c = cv.getContext('2d');
  const cx = cv.width / 2;
  const cy = cv.height / 2;
  const inner = Math.min(cv.width, cv.height) * 0.32;
  const outer = Math.hypot(cv.width, cv.height) * 0.56;
  const g = c.createRadialGradient(cx, cy, inner, cx, cy, outer);
  g.addColorStop(0, 'rgba(27,20,16,0)');
  g.addColorStop(0.62, 'rgba(27,20,16,' + (FILM.vignetteEdge * 0.34).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(27,20,16,' + FILM.vignetteEdge.toFixed(3) + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return { key: cv.width + 'x' + cv.height, canvas: cv };
}

export function filmGrainTile(index) {
  if (!grain) grain = buildGrain();
  if (!grain) return null;
  const i = ((index % FILM.grainTiles) + FILM.grainTiles) % FILM.grainTiles;
  return grain.tiles[i];
}

/* ------------------------------------------------------------------ gate weave */
// The whole picture is printed a fraction off centre: +1.2 px across, +0.8 px down, and back.
export function filmWeave(time, reduceMotion = false) {
  if (reduceMotion) return { x: 0, y: 0 };
  return {
    x: Math.sin(time * FILM.weaveFreqX) * FILM.weaveX,
    y: Math.sin(time * FILM.weaveFreqY) * FILM.weaveY,
  };
}

export function filmFlicker(time) {
  return FILM.flickerBase + FILM.flickerSwing * Math.sin(time * FILM.flickerFreq);
}

/* ------------------------------------------------------------------ dust and scratches */
// Two events a second, each 80 ms long. Which kind, and where, comes from the seeded generator, so
// a replayed reel shows the same dust in the same frames.
export function filmDust(time) {
  const slot = Math.floor(time * FILM.dustPerSecond);
  const phase = (time * FILM.dustPerSecond) % 1;
  if (phase * (1 / FILM.dustPerSecond) > FILM.dustLife) return null;
  const rand = seeded(0x1b873593 ^ (slot * 0xcc9e2d51));
  const scratch = rand() < 0.38;
  return {
    slot,
    scratch,
    x: 0.04 + rand() * 0.92,
    y: 0.06 + rand() * 0.86,
    len: scratch ? 0.05 + rand() * 0.16 : 0,
    size: 1 + rand() * 2.2,
    alpha: 0.22 + rand() * 0.3,
  };
}

/* ------------------------------------------------------------------ the composite */
// Draws the print over the frame: dust, grain, flicker and vignette, in that order. Screen space.
// `frame` is the tv draw state, { w, h, time, reduceMotion }.
export function drawFilm(ctx, frame) {
  const { w, h, time } = frame || {};
  if (!ctx || !w || !h) return;
  const reduce = !!(frame && frame.reduceMotion);

  // Dust and scratches sit under the grain, as they would on the print itself.
  if (!reduce) {
    const dust = filmDust(time);
    if (dust) {
      ctx.save();
      ctx.globalAlpha = dust.alpha;
      if (dust.scratch) {
        ctx.strokeStyle = 'rgba(255,250,235,.9)';
        ctx.lineWidth = Math.max(1, h * 0.0016);
        ctx.beginPath();
        ctx.moveTo(dust.x * w, dust.y * h);
        ctx.lineTo(dust.x * w + h * 0.004, (dust.y + dust.len) * h);
        ctx.stroke();
      } else {
        ctx.fillStyle = MIDNIGHT.ink;
        ctx.beginPath();
        ctx.ellipse(dust.x * w, dust.y * h, dust.size * 1.3, dust.size, 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Grain and vignette are baked together into one cached overlay, rebuilt only when the grain
  // tile changes (12 a second). Each frame then costs one drawImage instead of three full-screen
  // passes, which keeps the TV smooth on an older browser.
  const index = reduce ? 0 : Math.floor(time * FILM.grainFps) % FILM.grainTiles;
  const sizeKey = Math.round(w) + 'x' + Math.round(h);
  const key = sizeKey + ':' + index + (reduce ? ':r' : '');
  // Keep one correctly sized composite canvas and repaint it as the grain tile advances.
  // Allocating a full-screen canvas every 83 ms creates avoidable garbage-collection spikes.
  if (!overlay || overlay.sizeKey !== sizeKey) {
    const cv = makeCanvas(Math.round(w), Math.round(h));
    if (!cv) return;
    overlay = { key: '', sizeKey, canvas: cv };
  }
  if (overlay.key !== key) {
    const cv = overlay.canvas;
    const oc = cv.getContext('2d');
    oc.setTransform(1, 0, 0, 1, 0, 0);
    oc.clearRect(0, 0, cv.width, cv.height);
    const tile = filmGrainTile(index);
    if (tile) {
      let patterns = patternCache.get(oc);
      if (!patterns) { patterns = []; patternCache.set(oc, patterns); }
      if (!patterns[index]) patterns[index] = oc.createPattern(tile, 'repeat');
      const pattern = patterns[index];
      if (pattern) {
        oc.save();
        oc.globalAlpha = FILM.grainAlpha * (reduce ? 0.5 : 1);
        oc.fillStyle = pattern;
        oc.fillRect(0, 0, cv.width, cv.height);
        oc.restore();
      }
    }
    if (!vignette || vignette.key !== cv.width + 'x' + cv.height) {
      vignette = buildVignette(cv.width, cv.height);
    }
    if (vignette) oc.drawImage(vignette.canvas, 0, 0, cv.width, cv.height);
    overlay.key = key;
  }
  ctx.drawImage(overlay.canvas, 0, 0, w, h);
}
export function resetFilmCaches() {
  grain = null;
  vignette = null;
  overlay = null;
}
