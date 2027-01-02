// character-face.js — eyes, brows, mouths and cheeks for the cast.
import {
  TAU, INK, PAPER, DETAIL_W, RUBBER_PINK_LO, CHEEK,
  clamp, num, inked, facet, detailLine, rrectPath, pathSmooth, crayonLine, sketchStroke, wobblePts,
} from './character-kit.js';
import { faceExtras } from './character-wardrobe.js';
import { starPupil, shades, monocle } from './character-outfits.js';

/* ------------------------------------------------------------------ faces: eyes, mouths, cheeks */
// Simple dark rounded oval eyes with one small white highlight. No sclera, no rings, no lids.
function eye(c, x, y, lookX, lookY, mode, detail, side, look) {
  const ox = clamp(lookX, -1, 1) * 1.6;
  const oy = clamp(lookY, -1, 1) * 2.2;
  if (mode === 'closed' || mode === 'line') {
    crayonLine(c, [[x - 5.6, y - 0.4], [x - 2.6, y + 2.0], [x + 2.6, y + 2.0], [x + 5.6, y - 0.4]], { width: 3.2, amp: 0.5, seed: 51 + side, smooth: true });
    return;
  }
  if (mode === 'happy') {
    // Closed-arc smiling eye: an upward crescent.
    crayonLine(c, [[x - 5.8, y + 2.4], [x - 2.6, y - 1.8], [x + 2.6, y - 1.8], [x + 5.8, y + 2.4]], { width: 3.2, amp: 0.5, seed: 52 + side, smooth: true });
    return;
  }
  if (mode === 'sleepy' || mode === 'sad') {
    crayonLine(c, [[x - 5.8, y - 0.2], [x, y + 2.0], [x + 5.8, y - 0.2]], { width: 3.0, amp: 0.4, seed: 53 + side, smooth: true });
    return;
  }
  if (mode === 'squint' || mode === 'angry') {
    // > < eyes: the point faces inwards.
    const ox2 = x + side * 5.0;
    const tip = x - side * 4.6;
    crayonLine(c, [[ox2, y - 6.2], [tip, y], [ox2, y + 6.2]], { width: 3.4, amp: 0.5, seed: 54 + side, smooth: false });
    return;
  }
  if (mode === 'x') {
    crayonLine(c, [[x - 5.4, y - 6.0], [x + 5.0, y + 5.6]], { width: 3.2, amp: 0.5, seed: 55 + side, smooth: false });
    crayonLine(c, [[x + 5.4, y - 6.0], [x - 5.0, y + 5.6]], { width: 3.2, amp: 0.5, seed: 56 + side, smooth: false });
    return;
  }
  // Solid dark oval eye: no big white sclera, only a tiny glint at most.
  const rx = 5.0, ry = 6.9;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    pts.push([x + ox + Math.cos(a) * rx, y + oy + Math.sin(a) * ry]);
  }
  c.beginPath();
  pathSmooth(c, pts, true);
  c.fillStyle = INK;
  c.fill();
  if (mode === 'star') {
    starPupil(c, x + ox, y + oy, 3.4);
    return;
  }
  // A very small glint, upper left.
  facet(c, (q) => q.arc(x + ox - 1.6, y + oy - 2.4, detail >= 3 ? 1.25 : 0.95, 0, TAU), PAPER);
}

const BROW_ANGLE = { flat: 0, up: -0.16, down: 0.22, worried: -0.3, angry: 0.4 };

function brow(c, x, y, mode, side, detail) {
  if (detail < 2 || !mode || mode === 'none' || mode === 'flat') return;
  const tilt = BROW_ANGLE[mode] ?? 0;
  c.save();
  c.translate(x, y);
  c.rotate(side * tilt);
  crayonLine(c, [[-5, 0], [0, -1.8], [5, 0]], { width: 2.8, amp: 0.4, seed: 58 + side, smooth: true });
  c.restore();
}

function mouth(c, x, y, mode, detail) {
  if (detail < 1) return;
  c.save();
  c.translate(x, y);
  mouthShape(c, mode, detail);
  c.restore();
}

function mouthShape(c, mode, detail) {
  if (!mode) mode = 'grin';
  if (mode === 'grin' || mode === 'smile' || mode === 'open') {
    // Wide open happy mouth: about a third of the face width, dark inside, round tongue at the bottom.
    const pts = wobblePts([
      [-13.2, -4.2], [-6.6, -2.4], [0, -3.4], [6.6, -2.4], [13.2, -4.2],
      [12.4, 2.4], [8.2, 8.8], [0, 12.0], [-8.2, 8.8], [-12.4, 2.4],
    ], 0.55, 57);
    const build = (q) => pathSmooth(q, pts, true);
    c.beginPath(); build(c);
    c.fillStyle = INK;
    c.fill();
    sketchStroke(c, build, 1.6, INK);
    if (detail >= 2) {
      c.save();
      c.beginPath(); build(c); c.clip();
      facet(c, (q) => q.ellipse(0, 9.6, 7.0, 4.6, 0, 0, TAU), '#E98C84');
      facet(c, (q) => q.ellipse(-1.6, 8.6, 3.0, 2.2, -0.3, 0, TAU), '#F4A99E');
      c.restore();
    }
    return;
  }
  if (mode === 'o') {
    const pts = wobblePts([[0, -5.6], [3.2, -3.4], [4.2, 0.4], [2.6, 4.4], [0, 5.6], [-2.6, 4.4], [-4.2, 0.4], [-3.2, -3.4]], 0.4, 59);
    c.beginPath(); pathSmooth(c, pts, true);
    c.fillStyle = INK; c.fill();
    if (detail >= 2) {
      c.save();
      c.beginPath(); pathSmooth(c, pts, true); c.clip();
      facet(c, (q) => q.ellipse(0, 4.4, 2.5, 2.6, 0, 0, TAU), '#E88490');
      c.restore();
    }
    return;
  }
  if (mode === 'grit') {
    inked(c, (q) => rrectPath(q, -8.4, -3.0, 16.8, 7.8, 3.2), '#FFF6E4', DETAIL_W);
    if (detail >= 2) {
      detailLine(c, (q) => { q.moveTo(-2.8, -2); q.lineTo(-2.8, 4.4); q.moveTo(2.8, -2); q.lineTo(2.8, 4.4); }, 1.8, INK, 0.7);
    }
    return;
  }
  if (mode === 'wobble') {
    crayonLine(c, [[-9, 1], [-4.5, -2.6], [0, 1.2], [4.6, 4.2], [9.4, 0]], { width: 3.0, amp: 0.5, seed: 60, smooth: true });
    return;
  }
  if (mode === 'sly') {
    crayonLine(c, [[-8.4, 2], [-1, 5.2], [6.6, 1.6], [9.6, -2]], { width: 3.0, amp: 0.4, seed: 61, smooth: true });
    return;
  }
  if (mode === 'frown') {
    crayonLine(c, [[-7.4, 3.6], [0, -3.4], [7.4, 3.6]], { width: 3.2, amp: 0.5, seed: 62, smooth: true });
    return;
  }
  if (mode === 'x') {
    crayonLine(c, [[-5.4, -2.6], [5.4, 4.4]], { width: 3.2, amp: 0.4, seed: 63, smooth: false });
    crayonLine(c, [[5.4, -2.6], [-5.4, 4.4]], { width: 3.2, amp: 0.4, seed: 64, smooth: false });
    return;
  }
  // 'line': a quiet closed smile.
  crayonLine(c, [[-7.6, -0.6], [0, 4.4], [7.6, -0.6]], { width: 3.0, amp: 0.5, seed: 65, smooth: true });
}

const MOUTH_FOR = {
  idle: 'grin', happy: 'grin', cheer: 'grin', curious: 'o', eager: 'grin', focus: 'line',
  confused: 'wobble', startled: 'o', frustrated: 'frown', hurt: 'x', wink: 'grin', sad: 'frown', sleepy: 'line',
};
const MOUTH_ALIAS = {
  neutral: null, smile: 'grin', grin: 'grin', open: 'grin', o: 'o', grit: 'grit',
  wobble: 'wobble', sly: 'sly', x: 'x', hurt: 'x', tongue: 'grin', ooh: 'o', line: 'line', frown: 'frown',
};
const BROW_FOR = {
  idle: null, happy: null, cheer: null, curious: null, eager: null, focus: null,
  confused: null, startled: null, frustrated: null, hurt: null,
};
const EYES_FOR = {
  happy: 'happy', frustrated: 'squint', angry: 'squint', hurt: 'x', wink: 'wink',
  sad: 'sleepy', sleepy: 'sleepy',
};

export function face(c, p, look, detail, y) {
  const gap = 8.6;
  const lookX = clamp(num(p.lookX, 0), -1, 1);
  const lookY = clamp(num(p.lookY, 0) + (p.expression === 'startled' ? -0.7 : 0), -1, 1);
  let mode = p.blink ? 'closed' : (p.eyes || 'dot');
  if (p.wink) mode = 'wink';
  if (look && look.face === 'sleepy' && mode === 'dot') mode = 'sleepy';
  const style = (look && look.eyes) || 'pie';
  if (style === 'shades') {
    shades(c, gap, y, lookX, lookY, detail);
  } else {
    for (const side of [-1, 1]) {
      let m = mode;
      if (m === 'wink') m = side < 0 ? 'closed' : 'dot';
      if (style === 'starstruck' && m === 'dot') m = 'star';
      eye(c, side * gap, y, lookX * (side || 1), lookY, m, detail, side, look);
    }
    if (style === 'monocle') monocle(c, gap, y, detail);
  }
  brow(c, -gap, y - 16.5, p.brow || null, -1, detail);
  brow(c, gap, y - 16.5, p.brow || null, 1, detail);
  mouth(c, 0, y + 17, p.mouth || 'grin', detail);
  // Larger pink blush ovals at the cheek edge.
  if (detail >= 2) {
    const base = c.globalAlpha;
    c.save();
    c.globalAlpha = base * 0.84;
    for (const side of [-1, 1]) {
      const bx = side * (gap + 12.2), by = y + 10.5;
      facet(c, (q) => q.ellipse(bx, by, 6.0, 3.6, side * 0.14, 0, TAU), CHEEK);
      c.globalAlpha = base * 0.4;
      facet(c, (q) => q.ellipse(bx + side * 1.4, by + 0.6, 3.0, 1.6, 0, 0, TAU), RUBBER_PINK_LO);
      c.globalAlpha = base * 0.84;
    }
    c.restore();
  }
  faceExtras(c, { x: 0, y }, look && look.face, detail);
}


export { MOUTH_FOR, MOUTH_ALIAS, BROW_FOR, EYES_FOR };
