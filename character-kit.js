// character-kit.js — crayon / coloured-pencil palette and sketched drawing primitives for the cast.
//
// Everything the cast is made of lives here: a seeded wobble so outlines feel hand drawn, a cached
// paper-grain pattern (one offscreen canvas, built once) and fill helpers that lay down base colour,
// pencil grain, a light left stripe, a soft right shade and diagonal hatch strokes — no gradients,
// no blur, no per-frame random.
import { COLORS, MIDNIGHT } from './theme.js';
import { makeCanvas } from './canvas-factory.js';

export const TAU = Math.PI * 2;
export const INK = '#2A1B12';                       // dark brown-black sketch ink
export const PAPER = '#FFFFFF';
export const PAPER_HI = '#FFF8E8';
export const OUTLINE = 4.6;                          // character outline weight in local units
export const DETAIL_W = 2.8;                         // inner detail strokes
export const GLOVE = '#FFFBF2';                      // warm cream-white mitten paws
export const BOOT = '#2C857D';                       // default sneaker canvas (teal)
export const SOLE = '#F8EEDD';                       // cream rubber soles
export const LIMB = '#4A3120';                       // thick dark-brown crayon limbs
export const WOOD = '#EAC490';
export const WOOD_LO = '#C48F5C';
export const WOOD_HI = '#F2CFA0';
export const GRAPHITE = '#3A2C24';
export const GRAPHITE_HI = '#6F5D50';
export const FERRULE = '#BFC9D6';
export const FERRULE_LO = '#8B97A8';
export const RUBBER = '#F3E3C6';                     // Mo's cream eraser body
export const RUBBER_LO = '#D8BF96';
export const RUBBER_HI = '#FFF7E6';
export const RUBBER_PINK = '#EE939C';                // Mo's pink top section
export const RUBBER_PINK_LO = '#CE6F7C';
export const RUBBER_PINK_HI = '#F8B8BC';
export const PENCIL_ERASER = '#F2A0AE';
export const PENCIL_ERASER_LO = '#C8777F';
export const TEAL = '#2C857D';                       // Tilly's band and default sneakers
export const TEAL_LO = '#1C625C';
export const TEAL_HI = '#57ADA4';
export const CHEEK = '#EE8C98';

// The Pencil's lead and the line she draws share one colour.
export const INK_COLOUR = {
  graphite: COLORS.graphite, blue: '#2F5BEA', red: '#D63B3B',
  green: '#1E8A5A', violet: '#6B3FA0', sepia: '#7A5230',
};

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const num = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

/* ------------------------------------------------------------------ seeded wobble (sketch lines) */
// One deterministic 0..1 value from a point index, a shape seed and the boiling frame. No random.
export function hash01(i, seed, frame = 0) {
  let h = Math.imul((i | 0) + 1, 374761393) ^ Math.imul((seed | 0) + 1, 668265263)
    ^ Math.imul((frame | 0) + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let FRAME = 0;
export function setSketchFrame(f) { FRAME = f | 0; }
export function sketchFrame() { return FRAME; }

// Offset every point of a closed or open polyline by a small seeded amount.
export function wobblePts(pts, amp, seed, frame = FRAME) {
  if (!amp) return pts;
  const out = new Array(pts.length);
  for (let i = 0; i < pts.length; i++) {
    const a = hash01(i, seed, frame);
    const b = hash01(i + 131, seed, frame);
    out[i] = [pts[i][0] + (a * 2 - 1) * amp, pts[i][1] + (b * 2 - 1) * amp];
  }
  return out;
}

/* ------------------------------------------------------------------ cached paper grain pattern */
let GRAIN_CANVAS = null;
function grainCanvas() {
  if (GRAIN_CANVAS) return GRAIN_CANVAS;
  const cv = makeCanvas(96, 96);
  if (!cv) return null;
  const g = cv.getContext('2d');
  let s = 987654321;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 560; i++) {
    const x = Math.floor(rnd() * 96);
    const y = Math.floor(rnd() * 96);
    const w = 1 + (rnd() < 0.35 ? 1 : 0);
    const h = 1 + (rnd() < 0.5 ? 1 : 0);
    g.fillStyle = i % 3
      ? `rgba(104,64,22,${(0.08 + rnd() * 0.18).toFixed(2)})`
      : `rgba(255,247,224,${(0.20 + rnd() * 0.28).toFixed(2)})`;
    g.fillRect(x, y, w, h);
  }
  // A few short paper fibres: diagonal flecks, never lines across a shape.
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 96, y = rnd() * 96, l = 2 + rnd() * 3;
    g.strokeStyle = `rgba(80,52,28,${(0.08 + rnd() * 0.1).toFixed(2)})`;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + l, y - l * 0.5);
    g.stroke();
  }
  GRAIN_CANVAS = cv;
  return cv;
}

const PATTERN_CACHE = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
export function grainPattern(ctx) {
  if (!PATTERN_CACHE || !ctx || typeof ctx.createPattern !== 'function') return null;
  let pat = PATTERN_CACHE.get(ctx);
  if (pat !== undefined) return pat;
  const cv = grainCanvas();
  pat = cv ? ctx.createPattern(cv, 'repeat') : null;
  PATTERN_CACHE.set(ctx, pat);
  return pat;
}

// Warm paper grain drawn over any already-filled rectangle (used by backdrops, not only the cast).
export function paperGrain(ctx, x, y, w, h, alpha = 0.5) {
  const pat = grainPattern(ctx);
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = (ctx.globalAlpha || 1) * alpha;
  ctx.fillStyle = pat;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------------ path builders */
export function rrectPath(q, x, y, w, h, r) {
  const rr = Array.isArray(r) ? r : [r, r, r, r];
  const m = Math.min(Math.abs(w) / 2, Math.abs(h) / 2);
  const t = [0, 1, 2, 3].map((i) => Math.max(0, Math.min(m, Number(rr[i] ?? rr[0]) || 0)));
  q.moveTo(x + t[0], y);
  q.lineTo(x + w - t[1], y);
  q.quadraticCurveTo(x + w, y, x + w, y + t[1]);
  q.lineTo(x + w, y + h - t[2]);
  q.quadraticCurveTo(x + w, y + h, x + w - t[2], y + h);
  q.lineTo(x + t[3], y + h);
  q.quadraticCurveTo(x, y + h, x, y + h - t[3]);
  q.lineTo(x, y + t[0]);
  q.quadraticCurveTo(x, y, x + t[0], y);
  q.closePath();
}

export function pathPoly(q, pts, close = true) {
  if (!pts.length) return;
  q.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) q.lineTo(pts[i][0], pts[i][1]);
  if (close) q.closePath();
}

// Smooth closed/open curve through points: midpoints become anchors, points become controls.
export function pathSmooth(q, pts, close = true) {
  const n = pts.length;
  if (!n) return;
  if (n < 3) { pathPoly(q, pts, close); return; }
  if (close) {
    const mx = (pts[n - 1][0] + pts[0][0]) / 2, my = (pts[n - 1][1] + pts[0][1]) / 2;
    q.moveTo(mx, my);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      q.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    q.closePath();
  } else {
    q.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      q.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    q.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

export function smoothShape(c, pts) {
  return (q) => pathSmooth(q, pts, true);
}
export function polyShape(c, pts) {
  return (q) => pathPoly(q, pts, true);
}

/* ------------------------------------------------------------------ crayon ink primitives */
// Sketchy outline: a main stroke plus a thinner offset second pass, so the weight seems to waver.
export function sketchStroke(c, build, weight = OUTLINE, colour = INK, alpha = 1) {
  const base = c.globalAlpha;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  build(c);
  c.lineWidth = weight;
  c.strokeStyle = colour;
  c.globalAlpha = base * alpha;
  c.stroke();
  if (weight >= 3.2) {
    c.save();
    c.translate(0.6, -0.4);
    c.beginPath();
    build(c);
    c.lineWidth = weight * 0.5;
    c.globalAlpha = base * alpha * 0.6;
    c.stroke();
    c.restore();
  }
  c.restore();
}

// Diagonal hatch strokes clipped to whatever path the caller has already clipped to.
function hatchInside(c, bbox, colour, alpha, spacing, slope, seed) {
  const [bx, by, bw, bh] = bbox;
  const base = c.globalAlpha;
  const span = bw + bh + 20;
  c.save();
  c.strokeStyle = colour;
  c.lineWidth = 1.25;
  c.lineCap = 'round';
  c.globalAlpha = base * alpha;
  let idx = 0;
  for (let o = -span; o < span; o += spacing) {
    const j1 = (hash01(idx, seed, 7) - 0.5) * 2.2;
    const j2 = (hash01(idx + 53, seed, 7) - 0.5) * 2.2;
    const x0 = bx + o + j1;
    const y0 = by;
    const x1 = x0 + bh * slope;
    const y1 = by + bh + j2;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    idx++;
  }
  c.restore();
}

// Light vertical pencil grain: short strokes running down the shape, never a grey crosshatch.
export function verticalGrain(c, bbox, colour, alpha, spacing, seed) {
  const [bx, by, bw, bh] = bbox;
  const base = c.globalAlpha;
  c.save();
  c.strokeStyle = colour;
  c.lineCap = 'round';
  let idx = 0;
  for (let x = bx; x <= bx + bw; x += spacing) {
    const n = 1 + Math.floor(hash01(idx, seed, 5) * 2);
    for (let k = 0; k < n; k++) {
      const h1 = hash01(idx * 7 + k, seed, 11);
      const h2 = hash01(idx * 7 + k + 31, seed, 11);
      const y0 = by + h1 * (bh - 14);
      const len = 10 + h2 * Math.min(30, bh * 0.32);
      const dx = (hash01(idx, seed + k, 13) - 0.5) * 1.6;
      c.lineWidth = 0.9 + h2 * 0.9;
      c.globalAlpha = base * alpha * (0.55 + h1 * 0.45);
      c.beginPath();
      c.moveTo(x + dx, y0);
      c.quadraticCurveTo(x + dx + (h2 - 0.5) * 1.8, y0 + len * 0.5, x + dx + (h1 - 0.5) * 1.2, y0 + len);
      c.stroke();
    }
    idx++;
  }
  c.restore();
}

// The main crayon shape: base colour, optional left light stripe and right shade, grain, hatch or
// vertical pencil grain, then a sketchy ink outline. `pts` are already wobbled by the caller.
export function crayonShape(c, pts, colour, opts = {}) {
  const smooth = opts.smooth !== false;
  const weight = opts.weight ?? OUTLINE;
  const seed = opts.seed ?? 1;
  const bbox = opts.bbox;
  const base = c.globalAlpha;
  const build = (q) => (opts.sharp ? pathPoly(q, pts, true) : pathSmooth(q, pts, true));
  c.save();
  c.beginPath();
  build(c);
  c.fillStyle = colour;
  c.fill();
  if (bbox) {
    c.save();
    c.beginPath();
    build(c);
    c.clip();
    const [bx, by, bw, bh] = bbox;
    if (opts.hi) {
      c.globalAlpha = base * 0.55;
      c.fillStyle = opts.hi;
      c.fillRect(bx + bw * 0.12, by, bw * 0.18, bh);
    }
    if (opts.lo) {
      c.globalAlpha = base * 0.42;
      c.fillStyle = opts.lo;
      c.fillRect(bx + bw * 0.7, by, bw * 0.3 + 4, bh);
    }
    const pat = grainPattern(c);
    if (pat) {
      c.globalAlpha = base * (opts.grainAlpha ?? 0.6);
      c.fillStyle = pat;
      c.fillRect(bx, by, bw, bh);
      c.globalAlpha = base;
    }
    if (opts.hatch) {
      hatchInside(c, bbox, opts.hatch, opts.hatchAlpha ?? 0.26, opts.hatchSpacing ?? 5.5, opts.hatchSlope ?? -0.85, seed);
    }
    if (opts.vGrain) {
      const vg = opts.vGrain;
      verticalGrain(c, bbox, vg.colour || opts.hatch || '#B8791A', vg.alpha ?? 0.32, vg.spacing ?? 7.5, seed + 3);
    }
    if (opts.hi && opts.hatchHi === true) {
      hatchInside(c, bbox, opts.hi, 0.2, 10, -0.85, seed + 19);
    }
    c.restore();
  }
  if (weight > 0) sketchStroke(c, build, weight, opts.lineColor || INK);
  c.restore();
}

// A flat crayon patch (no outline): base + grain, clipped to the path, within a bbox.
export function crayonPatch(c, build, colour, bbox, opts = {}) {
  const base = c.globalAlpha;
  c.save();
  c.beginPath();
  build(c);
  c.fillStyle = colour;
  c.fill();
  if (bbox) {
    c.save();
    c.beginPath();
    build(c);
    c.clip();
    const [bx, by, bw, bh] = bbox;
    if (opts.hi) {
      c.globalAlpha = base * 0.45;
      c.fillStyle = opts.hi;
      c.fillRect(bx + bw * 0.1, by, bw * 0.2, bh);
    }
    if (opts.lo) {
      c.globalAlpha = base * 0.35;
      c.fillStyle = opts.lo;
      c.fillRect(bx + bw * 0.72, by, bw * 0.3, bh);
    }
    const pat = grainPattern(c);
    if (pat) {
      c.globalAlpha = base * (opts.grainAlpha ?? 0.55);
      c.fillStyle = pat;
      c.fillRect(bx, by, bw, bh);
      c.globalAlpha = base;
    }
    if (opts.hatch) hatchInside(c, bbox, opts.hatch, opts.hatchAlpha ?? 0.22, opts.hatchSpacing ?? 6.8, opts.hatchSlope ?? -0.85, opts.seed ?? 3);
    if (opts.vGrain) {
      const vg = opts.vGrain;
      verticalGrain(c, bbox, vg.colour || opts.hatch || '#B8791A', vg.alpha ?? 0.28, vg.spacing ?? 7.5, (opts.seed ?? 3) + 5);
    }
    c.restore();
  }
  c.restore();
}

// A wobbly crayon line (limbs, mouths, accent strokes) with a slightly varied second pass.
export function crayonLine(c, pts, opts = {}) {
  const width = opts.width ?? 3.4;
  const wob = opts.amp ? wobblePts(pts, opts.amp, opts.seed ?? 5, opts.frame ?? FRAME) : pts;
  const build = (q) => {
    if (wob.length < 2) return;
    q.moveTo(wob[0][0], wob[0][1]);
    if (opts.smooth !== false && wob.length > 2) {
      for (let i = 1; i < wob.length - 1; i++) {
        const a = wob[i], b = wob[i + 1];
        q.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      q.lineTo(wob[wob.length - 1][0], wob[wob.length - 1][1]);
    } else {
      for (let i = 1; i < wob.length; i++) q.lineTo(wob[i][0], wob[i][1]);
    }
  };
  sketchStroke(c, build, width, opts.colour || INK, opts.alpha ?? 1);
}

// A single curved limb segment (already final points): dark brown wax line, round caps.
export function limbArc(c, x0, y0, cx, cy, x1, y1, width = 6.2, colour = LIMB, seed = 9) {
  const base = c.globalAlpha;
  const wob = (hash01(3, seed, FRAME) - 0.5) * 1.6;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = width + 1.6;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(cx + wob, cy + wob, x1, y1);
  c.stroke();
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(cx + wob, cy + wob, x1, y1);
  c.stroke();
  // A thin lighter wax streak along the limb reads as crayon, not plastic.
  c.globalAlpha = base * 0.3;
  c.strokeStyle = '#8A6446';
  c.lineWidth = Math.max(1.4, width * 0.3);
  c.beginPath();
  c.moveTo(x0 + 1.4, y0 - 1.2);
  c.quadraticCurveTo(cx + wob + 1.4, cy + wob - 1.2, x1 + 1.4, y1 - 1.2);
  c.stroke();
  c.restore();
}

// Hand-drawn hatch shadow on the ground under a character (replaces a flat ellipse).
export function groundHatch(c, half) {
  const base = c.globalAlpha;
  const w = half * 1.05 + 10;
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = '#7A5A3C';
  c.lineWidth = 1.5;
  c.globalAlpha = base * 0.4;
  const n = Math.max(6, Math.round(w / 4.5));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = -w + t * w * 2;
    const h = Math.sqrt(Math.max(0.05, 1 - (x / (w * 1.08)) ** 2)) * 5.2;
    const j = (hash01(i, 41, FRAME) - 0.5) * 2;
    c.beginPath();
    c.moveTo(x - h * 0.6 + j, 2.8 + h * 0.3);
    c.lineTo(x + h * 0.5 + j, 2.8 - h * 0.5);
    c.stroke();
  }
  // A few light dots of paper dust right under the soles.
  c.fillStyle = '#C9AE86';
  c.globalAlpha = base * 0.45;
  for (let i = 0; i < 5; i++) {
    const x = (hash01(i, 77, FRAME) - 0.5) * w * 1.4;
    c.fillRect(x, 1.4 + hash01(i, 78, FRAME) * 2.4, 1.6, 1.2);
  }
  c.restore();
}

/* ------------------------------------------------------------------ legacy flat primitives */
// Kept for the supporting cast, toppers and accessories: fill then ink outline.
export function inked(c, build, colour, weight = OUTLINE) {
  c.beginPath();
  build(c);
  c.fillStyle = colour;
  c.fill();
  c.lineWidth = weight;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}

export function strokePath(c, build, weight = OUTLINE, colour = INK) {
  c.beginPath();
  build(c);
  c.lineWidth = weight;
  c.strokeStyle = colour;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}

export function facet(c, build, colour) {
  c.beginPath();
  build(c);
  c.fillStyle = colour;
  c.fill();
}

export function detailLine(c, build, weight = DETAIL_W, colour = INK, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.beginPath();
  build(c);
  c.lineWidth = weight;
  c.strokeStyle = colour;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

export function shadeRight(c, build, colour, half, top, bottom) {
  c.save();
  c.beginPath();
  c.rect(half * 0.34, top - 6, half * 2, bottom - top + 12);
  c.clip();
  facet(c, build, colour);
  c.restore();
}

export function highlight(c, x, y, w, h, alpha = 0.4) {
  c.save();
  c.globalAlpha *= alpha;
  facet(c, (q) => rrectPath(q, x, y, w, h, h / 2), PAPER);
  c.restore();
}

export function noodle(c, x0, y0, x1, y1, bend, colour = LIMB, width = 8, rim = OUTLINE) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const cx = (x0 + x1) / 2 - (dy / len) * bend;
  const cy = (y0 + y1) / 2 + (dx / len) * bend;
  const pass = (w, col) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(cx, cy, x1, y1);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.stroke();
  };
  pass(width + rim * 2, INK);
  pass(width, colour);
}

export function fillPts(c, pts, colour) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

export function fillPath(c, path, colour) {
  c.beginPath();
  path(c);
  c.fillStyle = colour;
  c.fill();
}
