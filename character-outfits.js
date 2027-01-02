// character-outfits.js — crayon gloves, sneakers and the extra eye styles.
import {
  TAU, INK, OUTLINE, PAPER, BOOT, SOLE, RUBBER_PINK, RUBBER_PINK_LO, TEAL, TEAL_LO,
  GLOVE, highlight, facet, inked, detailLine, rrectPath, crayonShape, crayonPatch,
  sketchStroke, wobblePts, pathSmooth, pathPoly, hash01,
} from './character-kit.js';

/* ------------------------------------------------------------------ big cartoon gloves */
// A cartoon glove: one silhouette traced round a chunky palm, with three finger bumps, a thumb and
// a flared cuff underneath. Drawing the hand as a single closed path keeps the outline clean at
// phone size; the crayon fill adds grain and a sketchy ink edge on top.
const GLOVE_SHAPES = {
  open: { r: 5.0, xs: [-10.4, 0, 10.4], tops: [-17.8, -20.2, -18.2] },
  splay: { r: 4.4, xs: [-12.6, -4.2, 4.2, 12.6], tops: [-14.6, -18.2, -18.6, -15.0] },
  fist: { r: 5.4, xs: [-8.6, 0, 8.6], tops: [-7.2, -8.2, -7.4] },
  grip: { r: 5.4, xs: [-8.6, 0, 8.6], tops: [-8.0, -9.0, -8.2] },
  point: { r: 5.0, xs: [-8.8, 0, 9.0], tops: [-22.4, -8.0, -7.2] },
  thumb: { r: 5.4, xs: [-8.6, 0, 8.6], tops: [-7.2, -8.2, -7.4], up: true },
};
const PALM = { half: 13.8, top: -7.2, bottom: 9.6 };
const THUMB = { x: 11.8, y: 1.6, r: 5.4 };

function fingersOf(shape) {
  return shape.xs.map((x, i) => ({ x, top: shape.tops[i], r: shape.r }));
}

// Trace the hand as one closed silhouette: soft mitten paws, not human hands. One rounded paw
// outline with a thumb bump, built from quadratic curves (no separate finger arcs).
function glovePath(q, shape, fingers) {
  const top = Math.min(...fingers.map((f) => f.top));
  const w = PALM.half;
  const t = Math.max(-19.5, Math.min(-7.0, top));
  q.moveTo(-w * 0.82, PALM.bottom - 0.8);
  q.quadraticCurveTo(-w - 2.2, PALM.bottom - 6.5, -w + 0.2, -1.0);
  q.quadraticCurveTo(-w + 0.4, t + 6.0, -w + 3.4, t + 1.4);
  q.quadraticCurveTo(-w * 0.35, t - 1.2, 0, t - 1.6);
  q.quadraticCurveTo(w * 0.42, t - 1.0, w - 3.0, t + 2.2);
  q.quadraticCurveTo(w + 0.4, t + 8.0, w - 1.2, 1.8);
  // The thumb bump sits on the outer side, then the heel of the palm curves back.
  q.quadraticCurveTo(THUMB.x + THUMB.r * 0.9, THUMB.y - THUMB.r * 1.1, THUMB.x + THUMB.r * 0.2, THUMB.y + THUMB.r * 0.5);
  q.quadraticCurveTo(w + 0.8, PALM.bottom - 4.4, w - 2.0, PALM.bottom - 0.4);
  q.quadraticCurveTo(0, PALM.bottom + 2.8, -w * 0.82, PALM.bottom - 0.8);
  q.closePath();
}

// §5 glove styles. Same hand underneath, so every pose still reads; only the material changes.
export const GLOVE_STYLES = Object.freeze({
  white: Object.freeze({ fill: '#FFFDF6', cuff: '#E8DCC2', fold: '#EFE6D4', knit: false }),
  mitten: Object.freeze({ fill: '#E3C7AE', cuff: '#B6543F', fold: '#C9A78E', knit: true }),
  boxing: Object.freeze({ fill: '#C8453E', cuff: '#8E2B26', fold: '#A93830', knit: false }),
  magician: Object.freeze({ fill: '#F9F4E6', cuff: '#221C18', fold: '#DDD7C7', knit: false }),
  gold: Object.freeze({ fill: '#E9B84A', cuff: '#B4862A', fold: '#D2A03C', knit: false }),
});

// The glove: cuff, silhouette, grain, creases and a highlight. Everything stays flat crayon.
export function glove(c, x, y, angle, shape = 'open', detail = 3, scale = 0.88, style = 'white') {
  if (style === 'boxing') { boxingGlove(c, x, y, angle, scale, detail); return; }
  if (style === 'mitten') { mittenGlove(c, x, y, angle, scale, detail); return; }
  const shapeName = shape === 'thumb' ? 'thumb' : shape;
  const data = GLOVE_SHAPES[shapeName] || GLOVE_SHAPES.open;
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  drawGloveBody(c, data, st, detail, style);
  c.restore();
}

function drawGloveBody(c, shape, st, detail, style = 'white') {
  const fingers = fingersOf(shape);
  // The cuff peeks out under the hand: drawn first, so the palm covers its top edge.
  c.save();
  c.beginPath();
  rrectPath(c, -8.8, PALM.bottom - 3.2, 17.6, 7.4, 3.4);
  c.fillStyle = st.cuff || st.fill;
  c.fill();
  sketchStroke(c, (q) => rrectPath(q, -8.8, PALM.bottom - 3.2, 17.6, 7.4, 3.4), OUTLINE * 0.42, INK);
  c.restore();

  const base = c.globalAlpha;
  const build = (q) => glovePath(q, shape, fingers);
  c.beginPath();
  build(c);
  c.fillStyle = st.fill;
  c.fill();
  // Grain + soft shading clipped inside the hand.
  c.save();
  c.beginPath();
  build(c);
  c.clip();
  c.globalAlpha = base * 0.34;
  c.fillStyle = st.fold || st.cuff || st.fill;
  c.fillRect(4, -24, 18, 36);
  if (detail >= 2) {
    for (let i = 1; i < fingers.length; i++) {
      const p = fingers[i - 1];
      const f = fingers[i];
      const nx = (p.x + f.x) / 2;
      const ny = Math.max(p.top, f.top) + Math.max(p.r, f.r) * 1.0;
      c.globalAlpha = base * 0.5;
      facet(c, (q) => q.ellipse(nx, ny, Math.min(p.r, f.r) * 0.62, Math.min(p.r, f.r) * 0.4, 0, 0, TAU), st.fold || st.cuff || st.fill);
    }
  }
  c.restore();
  sketchStroke(c, build, OUTLINE * 0.62, INK);
  if (detail >= 2) {
    // Two short knuckle ticks; the hand stays light and readable.
    detailLine(c, (q) => {
      q.moveTo(-4.6, 1.4);
      q.quadraticCurveTo(-3.4, 4.2, -4.2, 6.2);
      q.moveTo(2.4, 0.4);
      q.quadraticCurveTo(3.6, 3.4, 2.8, 5.6);
    }, 1.5, INK, 0.55);
    highlight(c, -PALM.half * 0.4, -PALM.half * 0.2, PALM.half * 0.3, PALM.half * 0.4, 0.35);
    if (style === 'magician') facet(c, (q) => q.arc(1.4, -2.6, 1.4, 0, TAU), '#E9B84A');
  }
  if (shape.up) {
    const tx = PALM.half - 5.0;
    inked(c, (q) => rrectPath(q, tx, -20.6, 8.0, 18.4, 4.0), st.fill, OUTLINE * 0.55);
    if (detail >= 2) {
      detailLine(c, (q) => { q.moveTo(tx + 1.0, -6.2); q.lineTo(tx + 7.0, -6.2); }, 1.7, INK, 0.35);
      highlight(c, tx + 1.4, -18.0, 2.2, 7.2, 0.35);
    }
  }
}

function mittenGlove(c, x, y, angle, scale, detail) {
  const st = GLOVE_STYLES.mitten;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale * 1.05, scale * 1.05);
  const main = [[-9, 6], [-12, -3], [-9, -12], [-2, -16], [6, -14], [11, -7], [11, 2], [7, 9], [-2, 10]];
  c.beginPath(); pathSmooth(c, main, true);
  crayonShape(c, main, st.fill, { smooth: true, weight: OUTLINE * 0.62, hi: '#F5E3D2', lo: '#C9A78E', bbox: [-14, -18, 28, 30], seed: 61, hatch: '#B08F76' });
  const thumb = [[-8, 1], [-15, -1], [-15, -6], [-11, -9], [-7, -6]];
  c.beginPath(); pathSmooth(c, thumb, true);
  inked(c, (q) => pathSmooth(q, thumb, true), st.fill, OUTLINE * 0.55);
  const cuff = [[-10, 7], [11, 7], [11, 16], [-10, 16]];
  inked(c, (q) => rrectPath(q, -10, 7, 21, 9, 4), st.cuff, OUTLINE * 0.45);
  if (detail >= 2) {
    detailLine(c, (q) => { for (const dx of [-6, 0, 6]) { q.moveTo(dx, 8.5); q.lineTo(dx, 14.5); } }, 2, INK, 0.5);
  }
  c.restore();
}

function boxingGlove(c, x, y, angle, scale, detail) {
  const st = GLOVE_STYLES.boxing;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale * 1.1, scale * 1.1);
  const main = [[-11, 8], [-15, -4], [-10, -14], [-1, -19], [9, -15], [14, -6], [12, 3], [8, 9], [-2, 10]];
  crayonShape(c, main, st.fill, { smooth: true, weight: OUTLINE * 0.62, hi: '#E06A5E', lo: '#8E2B26', bbox: [-16, -21, 32, 33], seed: 62, hatch: '#7E2520' });
  const thumb = [[4, -4], [14, -2], [13, 5], [4, 6]];
  inked(c, (q) => pathSmooth(q, thumb, true), st.fill, OUTLINE * 0.55);
  inked(c, (q) => rrectPath(q, -11, 7, 23, 9, 4), st.cuff, OUTLINE * 0.5);
  if (detail >= 2) {
    detailLine(c, (q) => { q.moveTo(-4, 2); q.lineTo(3, -3); q.moveTo(-2, 5); q.lineTo(5, 0); }, 2.2, '#FFF9EE', 0.85);
    highlight(c, -7, -9, 6, 4, 0.35);
  }
  c.restore();
}

/* ------------------------------------------------------------------ crayon sneakers and boots */
// §5 shoe styles. `classic` and `sneakers` are the reference canvas sneakers; the others keep the
// same footprint so a walk cycle can swap them without the legs moving.
export const SHOE_STYLES = Object.freeze(['classic', 'sneakers', 'galoshes', 'skates', 'clown']);

export function shoe(c, x, y, dir, colour = BOOT, detail = 3, style = 'classic', time = 0) {
  if (style === 'galoshes') { galosh(c, x, y, dir, detail, colour); return; }
  if (style === 'skates') { skate(c, x, y, dir, detail, time, colour); return; }
  if (style === 'clown') { clownShoe(c, x, y, dir, detail); return; }
  sneaker(c, x, y, dir, detail, colour || BOOT);
}

// Canvas sneaker: coloured upper, cream toe cap and a thick cream sole, sketch ink outline.
function sneaker(c, x, y, dir, detail, colour) {
  const col = colour || BOOT;
  const dark = mix(col, '#2A1B12', 0.32);
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  // Thick cream rubber sole, slightly larger than the upper (reference: chunky sole).
  const sole = [[-14, -6], [20.5, -6], [21.5, -2.6], [20, 0], [-12.5, 0], [-15, -2.8]];
  c.beginPath(); pathSmooth(c, sole, true);
  crayonShape(c, sole, SOLE, { smooth: true, weight: 3.4, hi: '#FFF9EC', lo: '#D9C6A2', bbox: [-15, -6, 37, 7], seed: 71, hatch: '#BFA680', grainAlpha: 0.45 });
  // Toe bumper line on the sole.
  detailLine(c, (q) => { q.moveTo(-12, -3.1); q.lineTo(19, -3.1); }, 1.4, INK, 0.35);

  // Canvas upper.
  const upper = [[-12.5, -14.5], [-3.5, -14.2], [4.5, -13.4], [12, -12], [18, -10], [20.5, -6.8], [15, -5.6], [-12.5, -5.6], [-14, -9], [-13.2, -12.6]];
  crayonShape(c, upper, col, { smooth: true, weight: 3.6, hi: mix(col, '#FFFFFF', 0.28), lo: dark, bbox: [-15, -16, 37, 12], seed: 72, hatch: dark, grainAlpha: 0.55 });
  // Cream toe cap.
  const cap = [[10, -12.4], [16.4, -11.4], [20.2, -7.2], [18.2, -5.9], [10.6, -5.9], [9.6, -9.2]];
  c.beginPath(); pathSmooth(c, cap, true);
  crayonPatch(c, (q) => pathSmooth(q, cap, true), SOLE, [-16, -16, 38, 13], { hi: '#FFF9EC', lo: '#D9C6A2', seed: 73, grainAlpha: 0.45 });
  sketchStroke(c, (q) => { q.moveTo(10, -12.2); q.quadraticCurveTo(8.8, -8.6, 10.8, -5.9); }, 2.2, INK);
  // Cream ankle collar.
  const collar = [[-12.4, -14.6], [-4.4, -14.6], [-4.8, -11.6], [-12.6, -11.4]];
  c.beginPath(); pathSmooth(c, collar, true);
  inked(c, (q) => pathSmooth(q, collar, true), mix(col, '#FFFFFF', 0.5), 2.2);
  if (detail >= 2) {
    // Two cream laces across the instep.
    for (const dx of [0, 4.2]) {
      sketchStroke(c, (q) => { q.moveTo(dx - 2.4, -12.6); q.lineTo(dx + 2.2, -9.2); }, 2.0, INK, 0.9);
      detailLine(c, (q) => { q.moveTo(dx - 2.2, -12.8); q.lineTo(dx + 2.0, -9.4); }, 1.1, '#FFF9EC', 0.95);
    }
    // Side stitch tick.
    detailLine(c, (q) => { q.moveTo(-8, -9.2); q.lineTo(-1, -8.4); }, 1.3, '#FFF9EC', 0.55);
  }
  c.restore();
}

// Rubber boot: tall shaft, rolled rim, cream sole and a buckle.
function galosh(c, x, y, dir, detail, colour) {
  const col = colour || '#3E7A5E';
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  const sole = [[-13, -5.4], [20, -5.4], [20.6, -1.4], [18.6, 0], [-12.6, 0], [-14, -2.2]];
  inked(c, (q) => pathSmooth(q, sole, true), SOLE, 3.0);
  const shaft = [[-11.5, -24], [-11.8, -6], [19, -6], [20.5, -9.8], [14, -13.4], [3.4, -14], [3, -24]];
  crayonShape(c, shaft, col, { smooth: true, weight: 3.6, hi: mix(col, '#FFFFFF', 0.25), lo: mix(col, '#2A1B12', 0.3), bbox: [-14, -25, 36, 21], seed: 75, hatch: mix(col, '#2A1B12', 0.35) });
  if (detail >= 2) {
    inked(c, (q) => rrectPath(q, -12.5, -26.5, 14, 5, 2.4), mix(col, '#2A1B12', 0.18), 2.2);
    inked(c, (q) => rrectPath(q, -9.5, -21, 4.4, 3.8, 1.2), '#E9B84A', 1.8);
  }
  c.restore();
}

// Roller skates: cream boot with a coloured stripe, chassis and two wheels that turn on the clock.
function skate(c, x, y, dir, detail, time, colour) {
  const col = colour || TEAL;
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  const boot = [[-11, -17], [-11.4, -7.6], [12, -7.6], [18, -9.2], [18.8, -12.4], [14, -16], [4.4, -17]];
  crayonShape(c, boot, '#F6EAD2', { smooth: true, weight: 3.4, hi: '#FFF9EC', lo: '#D9C6A2', bbox: [-13, -18, 33, 11], seed: 76, hatch: '#BFA680' });
  inked(c, (q) => rrectPath(q, -3, -15.6, 8, 4, 1.6), col, 1.8);
  inked(c, (q) => rrectPath(q, -13, -8, 31, 4.2, 1.8), '#BFC9D6', 2.2);
  const spin = time * 9;
  for (const wx of [-8, 8]) {
    facet(c, (q) => q.arc(wx, -1.8, 4.6, 0, TAU), RUBBER_PINK);
    sketchStroke(c, (q) => q.arc(wx, -1.8, 4.6, 0, TAU), 2.2, INK);
    c.save();
    c.translate(wx, -1.8);
    c.rotate(spin);
    detailLine(c, (q) => { q.moveTo(-2.8, 0); q.lineTo(2.8, 0); q.moveTo(0, -2.8); q.lineTo(0, 2.8); }, 1.6, INK, 0.75);
    c.restore();
  }
  c.restore();
}

// A clown shoe: long, floppy, curling at the toe, cream sole and a yellow pompom.
function clownShoe(c, x, y, dir, detail) {
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  const sole = [[-12, -4], [28, -4], [29, -1], [27, 0.4], [-12, 0.4]];
  inked(c, (q) => pathSmooth(q, sole, true), SOLE, 2.6);
  const body = [[-11, -10], [-13, -4], [-3, -3.6], [18, -3.6], [27, -5.4], [27.4, -11.4], [18, -13], [5, -15], [-5, -15.4]];
  crayonShape(c, body, '#C8453E', { smooth: true, weight: 3.4, hi: '#E06A5E', lo: '#8E2B26', bbox: [-14, -16, 43, 13], seed: 77, hatch: '#7E2520' });
  if (detail >= 2) {
    facet(c, (q) => q.arc(27, -8.6, 4.4, 0, TAU), '#E9B84A');
    sketchStroke(c, (q) => q.arc(27, -8.6, 4.4, 0, TAU), 2.0, INK);
    detailLine(c, (q) => { q.moveTo(-2, -8); q.lineTo(12, -6.4); }, 2.0, '#FFF9EE', 0.7);
  }
  c.restore();
}

function mix(a, b, k) {
  const pa = (a || '#000000').replace('#', '');
  const pb = (b || '#000000').replace('#', '');
  const ch = (s, i) => parseInt(s.slice(i, i + 2), 16);
  const f = (i) => Math.round(ch(pa, i) + (ch(pb, i) - ch(pa, i)) * k).toString(16).padStart(2, '0');
  return `#${f(0)}${f(2)}${f(4)}`;
}

export function starPupil(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.44 : r;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = '#E9B84A';
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.fill();
  c.stroke();
}

// Shades: one dark bar with two lenses, put on over the eyes. The brows stay on top of it.
export function shades(c, gap, y, lookX, lookY, detail) {
  const w = gap + 15;
  c.save();
  inked(c, (q) => {
    q.moveTo(-w, y - 8);
    q.lineTo(w, y - 8);
    q.quadraticCurveTo(w + 3, y - 6, w, y + 2);
    q.quadraticCurveTo(w - 4, y + 9, gap - 2, y + 8);
    q.quadraticCurveTo(0, y + 6, -gap + 2, y + 8);
    q.quadraticCurveTo(-w + 4, y + 9, -w, y + 2);
    q.quadraticCurveTo(-w - 3, y - 6, -w, y - 8);
    q.closePath();
  }, '#221C26');
  if (detail >= 2) {
    c.save();
    c.globalAlpha *= 0.5;
    facet(c, (q) => q.ellipse(-gap - 2, y - 2, 5, 3.4, -0.3, 0, TAU), '#7FC8E8');
    facet(c, (q) => q.ellipse(gap + 2, y - 2, 5, 3.4, -0.3, 0, TAU), '#7FC8E8');
    c.restore();
    detailLine(c, (q) => { q.moveTo(-gap - 5, y - 5); q.lineTo(-gap - 1, y - 5); q.moveTo(gap - 1, y - 5); q.lineTo(gap + 3, y - 5); }, 1.8, '#FFF9EE', 0.8);
  }
  c.restore();
}

// Monocle: one brass ring around the right eye with a short chain.
export function monocle(c, gap, y, detail) {
  c.save();
  c.strokeStyle = '#C9A227';
  c.lineWidth = 2.4;
  c.beginPath();
  c.arc(gap, y, 11.4, 0, TAU);
  c.stroke();
  if (detail >= 2) {
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(gap + 9, y + 8);
    c.quadraticCurveTo(gap + 16, y + 20, gap + 12, y + 30);
    c.stroke();
  }
  c.restore();
}

// Keep helpers referenced so old imports never break.
void crayonShape; void crayonPatch; void wobblePts; void pathPoly; void hash01; void pathSmooth; void RUBBER_PINK_LO; void GLOVE; void TEAL_LO; void PAPER;
