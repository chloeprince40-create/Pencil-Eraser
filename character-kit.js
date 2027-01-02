// character-kit.js — shared palette and flat ink primitives for the cast.
import { COLORS, MIDNIGHT } from './theme.js';

export const TAU = Math.PI * 2;
export const INK = '#1A0F10';                           // warm near-black, straight off the sheet
export const PAPER = '#FFFFFF';
export const PAPER_HI = '#FFFFFF';
export const OUTLINE = MIDNIGHT.outline.character;     // 5 units on characters and hazards
export const DETAIL_W = MIDNIGHT.outline.detail;              // 3 units on inner detail
export const GLOVE = '#FDF1E2';   // the sheet's white mitten
export const BOOT = '#2A8E8F';     // the sheet's teal canvas
export const SOLE = '#FDF2E3';     // white rubber sole and toe box
export const LIMB = '#3A3031';   // thin near-black hose, the sheet's thick line made into a limb
export const WOOD = '#FDD092';
export const WOOD_LO = '#F2B278';
export const GRAPHITE = '#3C3234';
export const GRAPHITE_HI = '#6B5C57';
export const FERRULE = '#BFC9D6';
export const FERRULE_LO = '#8B97A8';
export const RUBBER = '#FDEBD4';     // copy paper, not bubblegum
export const RUBBER_LO = '#F5DCC0';
export const RUBBER_HI = '#FFF4E4';
export const RUBBER_PINK = '#FE8182';  // the cap on top of Mo
export const RUBBER_PINK_LO = '#FD7779';
export const RUBBER_PINK_HI = '#FD9B9C';
export const PENCIL_ERASER = '#F2A0AE';
export const PENCIL_ERASER_LO = '#C8777F';

// The Pencil's lead and the line she draws share one colour (spec §7.2 of the old sheet, kept).
export const INK_COLOUR = {
  graphite: COLORS.graphite, blue: '#2F5BEA', red: '#D63B3B',
  green: '#1E8A5A', violet: '#6B3FA0', sepia: '#7A5230',
};

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const num = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

/* ------------------------------------------------------------------ ink primitives */
// Fill first, then stroke the same path: the ink sits half inside the shape at 5 units, which is the
// weight the spec asks for on characters and hazards.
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

// Stroke one path in ink with no fill: used to re-ink a silhouette after clipped fills.
export function strokePath(c, build, weight = OUTLINE, colour = INK) {
  c.beginPath();
  build(c);
  c.lineWidth = weight;
  c.strokeStyle = colour;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}

// A flat shape with no outline of its own: shadow facets, highlights, soles, teeth.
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

// One shadow shape on the right of a silhouette: clip to the right third, redraw it in the dark tone.
export function shadeRight(c, build, colour, half, top, bottom) {
  c.save();
  c.beginPath();
  c.rect(half * 0.34, top - 6, half * 2, bottom - top + 12);
  c.clip();
  facet(c, build, colour);
  c.restore();
}

// One small highlight on the upper left: a short flat bar, never a gradient.
export function highlight(c, x, y, w, h, alpha = 0.4) {
  c.save();
  c.globalAlpha *= alpha;
  facet(c, (q) => q.roundRect(x, y, w, h, h / 2), PAPER);
  c.restore();
}

// A noodle: quadratic between two joints, ink rim of 5 units either side of an 8-unit limb.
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
