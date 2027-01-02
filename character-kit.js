// character-kit.js — shared palette and flat ink primitives for the cast.
import { COLORS, MIDNIGHT } from './theme.js';

export const TAU = Math.PI * 2;
// The sheet's ink is a warm near-black, not the app's navy: characters get their own line colour.
export const INK = '#1E1613';
export const PAPER = '#FFFFFF';
export const PAPER_HI = '#FFFFFF';
export const OUTLINE = MIDNIGHT.outline.character;     // 4 units on characters and hazards
export const DETAIL_W = MIDNIGHT.outline.detail;              // 3 units on inner detail
export const GLOVE = MIDNIGHT.glove;
export const BOOT = MIDNIGHT.boot;
export const SOLE = '#3A2318';
export const LIMB = '#FFE9C6';   // short arms and legs share the warm cream of the mitten hands
// The painted sheet: dark rubber-hose limbs, white mittens, a teal sash and band, copy-paper cream
// and a dusty rose rubber. These are the sheet's own colours, not the earlier pastel set.
export const HOSE = '#221B18';
export const MITTEN = '#FFFCF5';
export const MITTEN_CUFF = '#F0E2CC';
export const MITTEN_FOLD = '#F5E9D6';
export const TEAL = '#3AAFA9';
export const TEAL_LO = '#27908B';
export const TEAL_HI = '#6FC9C3';
export const COPY_CREAM = '#FCF0D8';
export const COPY_CREAM_LO = '#EFDCC0';
export const ROSE = '#FC9298';
export const ROSE_LO = '#EE6A72';
export const ROSE_HI = '#FFA8AE';
export const SHEET_WOOD = '#FCCC90';
export const SHEET_WOOD_LO = '#E9AF72';
export const SHEET_LEAD = '#3C3030';
export const WOOD = '#E8C39A';
export const WOOD_LO = '#C2946A';
export const GRAPHITE = '#3B3543';
export const GRAPHITE_HI = '#6E6878';
export const FERRULE = '#BFC9D6';
export const FERRULE_LO = '#8B97A8';
export const RUBBER = '#F18CA5';
export const RUBBER_LO = '#C85D7B';
export const RUBBER_HI = '#FFC0CC';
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
