/* Pencil & Eraser — the cast, drawn in crayon and coloured pencil on warm cream paper.
 *
 * Tilly is a tall yellow hex pencil: hand-cut irregular body, sharpened wood cone with a scalloped
 * paint edge, big dark graphite tip, and a wide teal band that wraps diagonally from low left up to
 * mid right. Mo is a short wide cream block eraser: pink top section, two folded triangular corner
 * flaps sticking up from the top (cream outside, pink inside), and a wide teal band across the
 * middle. Both have thin dark-brown crayon limbs, big cream-white cartoon gloves and canvas sneakers
 * (teal for Tilly, pink for Mo) with cream toe caps and thick cream soles.
 *
 * Every fill has pencil grain, diagonal hatch strokes, a lighter stripe on the left and a soft shade
 * on the right. Outlines are dark brown-black sketchy lines that wobble slightly and vary in
 * weight. There are no gradients, no blurs and no per-frame random: the wobble uses a seeded hash
 * and the grain is one cached pattern canvas. The boil swaps three fixed offsets eight times a
 * second off the passed-in clock.
 *
 * The public API is unchanged: drawCharacter / drawPortrait paint a role at the origin (feet on y=0,
 * up the negative y axis) with CHAR_SCALE = 140 local units to a tile.
 */
import {
  PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES,
  TOOL_ANCHORS, MIDNIGHT,
} from './theme.js';
import {
  TAU, INK, PAPER, OUTLINE, DETAIL_W, GLOVE, WOOD, WOOD_LO, WOOD_HI, GRAPHITE, GRAPHITE_HI,
  FERRULE, RUBBER, RUBBER_LO, RUBBER_HI, RUBBER_PINK, RUBBER_PINK_LO, RUBBER_PINK_HI,
  PENCIL_ERASER, PENCIL_ERASER_LO, TEAL, TEAL_LO, TEAL_HI, CHEEK,
  clamp, num, inked, facet, detailLine, highlight, rrectPath, pathPoly, pathSmooth,
  crayonShape, crayonPatch, crayonLine, sketchStroke, wobblePts, limbArc, groundHatch,
  grainPattern, hash01, setSketchFrame, sketchFrame,
} from './character-kit.js';
import { sticker, topper, faceExtras } from './character-wardrobe.js';
import { glove, shoe, starPupil, shades, monocle } from './character-outfits.js';
import { drawTrail, drawGhostSprite } from './character-extras.js';

export { PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES } from './theme.js';
export { INK, PAPER, PAPER_HI, OUTLINE, INK_COLOUR } from './character-kit.js';
export { GLOVE_STYLES, SHOE_STYLES } from './character-outfits.js';
export { TRAIL_STYLES, DANCE_STYLES, drawTrail, drawGhostSprite, dancePose, drawSharp, drawDot } from './character-extras.js';

/* ------------------------------------------------------------------ geometry: faces and bodies */
const FACE_Y = { pencil: -104, eraser: -78 };
const REST_HAND = {
  pencil: { x: 42, y: -62 },
  eraser: { x: 56, y: -50 },
};
const CLIP_REST = { x: 42, y: -62 };

// Each body has its own silhouette. Values are local units, feet at y = 0, up the negative y axis.
// `crown` is the top of the paint / pink section, `top` the paint top, `wood` the lead base.
const PENCIL_BODIES = {
  hb: { label: 'Hex', half: 26, width: 26, crown: -172, top: -122, wood: -154, decal: -82, hip: 11, foot: 16, bottom: -30, halfBottom: 21 },
  mech: { label: 'Clicker', half: 23, width: 23, crown: -158, top: -116, wood: -142, decal: -78, hip: 10, foot: 15, bottom: -28, halfBottom: 19, clip: true },
  carpenter: { label: 'Flat', half: 30, width: 30, crown: -166, top: -120, wood: -150, decal: -80, hip: 12, foot: 17, bottom: -28, halfBottom: 27, flat: true },
  colour: { label: 'Crayon', half: 29, width: 29, crown: -152, top: -112, wood: -136, decal: -76, hip: 11, foot: 16, bottom: -30, halfBottom: 26, blunt: true },
  charcoal: { label: 'Charcoal', half: 27, width: 27, crown: -158, top: -116, wood: -141, decal: -80, hip: 11, foot: 16, bottom: -30, halfBottom: 24, blunt: true },
  redEditor: { label: 'Editor', half: 24, width: 24, crown: -170, top: -124, wood: -153, decal: -86, hip: 10, foot: 15, bottom: -30, halfBottom: 20 },
  artist: { label: 'Artist', half: 22, width: 22, crown: -168, top: -130, wood: -151, decal: -90, hip: 10, foot: 15, bottom: -28, halfBottom: 18 },
  gold: { label: 'Gold', half: 26, width: 26, crown: -172, top: -124, wood: -155, decal: -84, hip: 11, foot: 16, bottom: -30, halfBottom: 22 },
};

const ERASER_BODIES = {
  school: { label: 'Block', half: 46, width: 46, crown: -110, bottom: -18, decal: -27, hip: 20, foot: 23, radius: 15, ear: 1 },
  vinyl: { label: 'Snowslab', half: 50, width: 50, crown: -106, bottom: -16, decal: -26, hip: 21, foot: 24, radius: 12, ear: 0.85 },
  kneaded: { label: 'Dough', half: 49, width: 49, crown: -106, bottom: -18, decal: -27, hip: 21, foot: 24, radius: 22, ear: 0.55 },
  charcoal: { label: 'Night', half: 40, width: 40, crown: -116, bottom: -18, decal: -29, hip: 18, foot: 21, radius: 13, ear: 1.05 },
  chalk: { label: 'Board', half: 54, width: 54, crown: -102, bottom: -16, decal: -25, hip: 22, foot: 25, radius: 14, ear: 0.9 },
  ink: { label: 'Duo', half: 45, width: 45, crown: -112, bottom: -18, decal: -27, hip: 19, foot: 22, radius: 17, ear: 0.95 },
};

export const BODIES = Object.freeze({
  pencil: Object.freeze(PENCIL_BODIES),
  eraser: Object.freeze(ERASER_BODIES),
});

const PENCIL_FACE = FACE_Y.pencil;

function eraserFaceY(body) { return body.crown + 32; }
function eraserBandTop(body) { return eraserFaceY(body) + 24; }

function bodyOf(kind, look) {
  const set = kind === 'eraser' ? ERASER_BODIES : PENCIL_BODIES;
  const key = look && look.model;
  return set[key] || set[kind === 'eraser' ? 'school' : 'hb'];
}

export const CHAR_ANCHORS = Object.freeze({
  pencil: Object.freeze(Object.fromEntries(Object.keys(PENCIL_BODIES).map((m) => [m, Object.freeze({
    face: { x: 0, y: PENCIL_FACE },
    crown: { x: 0, y: PENCIL_BODIES[m].crown },
    decal: { x: 0, y: PENCIL_BODIES[m].decal },
    armL: { x: -REST_HAND.pencil.x, y: REST_HAND.pencil.y },
    armR: { x: REST_HAND.pencil.x, y: REST_HAND.pencil.y },
    feet: { x: 0, y: 0 },
  })]))),
  eraser: Object.freeze(Object.fromEntries(Object.keys(ERASER_BODIES).map((m) => [m, Object.freeze({
    face: { x: 0, y: eraserFaceY(ERASER_BODIES[m]) },
    crown: { x: 0, y: ERASER_BODIES[m].crown },
    decal: { x: 0, y: ERASER_BODIES[m].decal },
    armL: { x: -REST_HAND.eraser.x, y: REST_HAND.eraser.y },
    armR: { x: REST_HAND.eraser.x, y: REST_HAND.eraser.y },
    feet: { x: 0, y: 0 },
  })]))),
});

export const ANCHOR_NAMES = TOOL_ANCHORS;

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
  const rx = 5.1, ry = 6.5;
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
  // One small white highlight, upper left.
  facet(c, (q) => q.arc(x + ox - 1.7, y + oy - 2.4, detail >= 2 ? 1.7 : 1.4, 0, TAU), PAPER);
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
    // Open happy smile: dark inside, small pink tongue.
    const pts = wobblePts([[-8.6, -2.6], [0, -0.6], [8.6, -2.6], [7.2, 5.2], [0, 9.6], [-7.2, 5.2]], 0.55, 57);
    const build = (q) => pathSmooth(q, pts, true);
    c.beginPath(); build(c);
    c.fillStyle = INK;
    c.fill();
    sketchStroke(c, build, 1.4, INK);
    if (detail >= 2) {
      c.save();
      c.beginPath(); build(c); c.clip();
      facet(c, (q) => q.ellipse(0, 7.4, 4.8, 3.0, 0, 0, Math.PI), '#E88490');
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

function face(c, kind, p, look, detail, body) {
  const y = kind === 'eraser' ? eraserFaceY(body) : PENCIL_FACE;
  const gap = kind === 'eraser' ? 13 : 10.5;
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
  brow(c, -gap, y - 15.5, p.brow || null, -1, detail);
  brow(c, gap, y - 15.5, p.brow || null, 1, detail);
  mouth(c, 0, y + (kind === 'eraser' ? 16 : 16), p.mouth || 'grin', detail);
  // Small pink blush on both cheeks.
  if (detail >= 2) {
    const base = c.globalAlpha;
    c.save();
    c.globalAlpha = base * 0.72;
    for (const side of [-1, 1]) {
      const bx = side * (gap + 9.5), by = y + 9.5;
      facet(c, (q) => q.ellipse(bx, by, 4.6, 2.7, side * 0.16, 0, TAU), CHEEK);
      c.globalAlpha = base * 0.35;
      facet(c, (q) => q.ellipse(bx + side * 1.2, by + 0.5, 2.4, 1.2, 0, 0, TAU), RUBBER_PINK_LO);
    }
    c.restore();
  }
  faceExtras(c, { x: 0, y }, look && look.face, detail);
}

/* ------------------------------------------------------------------ the two leads */
function tillyBodyPts(b) {
  const half = b.half, top = b.top, bottom = b.bottom;
  const hb = b.halfBottom || half * 0.82;
  return [
    [-half, top + 10],
    [-half - 1.2, top + 34],
    [-half + 1.4, bottom - 14],
    [-hb + 2.4, bottom - 2.4],
    [-hb * 0.4, bottom + 1.4],
    [hb * 0.4, bottom + 1.4],
    [hb - 2.4, bottom - 2.4],
    [half - 1.4, bottom - 14],
    [half + 1.2, top + 34],
    [half, top + 10],
    [half - 8, top + 1],
    [0, top],
    [-half + 8, top + 1],
  ];
}

function coneBuild(half, top, leadBase, leadW, seed) {
  const f = sketchFrame();
  const w = (i, k) => (hash01(i + k, seed, f) - 0.5) * 1.4;
  return (q) => {
    q.moveTo(-half + w(1, 0), top - 1);
    q.quadraticCurveTo(-half * 0.62 + w(3, 2), (top + leadBase) / 2, -leadW + w(4, 4), leadBase);
    q.lineTo(leadW + w(5, 4), leadBase);
    q.quadraticCurveTo(half * 0.62 + w(6, 2), (top + leadBase) / 2, half + w(2, 0), top - 1);
    const sc = 4;
    for (let i = 0; i < sc; i++) {
      const x1 = half - ((i + 1) / sc) * half * 2;
      const xm = half - ((i + 0.5) / sc) * half * 2;
      q.quadraticCurveTo(xm + w(i, 8), top + 8.4 + w(i, 9) * 1.8, x1, top - 1 + w(i, 10));
    }
    q.closePath();
  };
}

function leadBuild(leadW, leadBase, crown, seed) {
  const f = sketchFrame();
  const w = (i, k) => (hash01(i + k, seed, f) - 0.5) * 1.2;
  const midY = (leadBase + crown) / 2;
  const tipY = crown;
  return (q) => {
    q.moveTo(-leadW + w(1, 0), leadBase + 1);
    q.quadraticCurveTo(-leadW * 0.55 + w(2, 2), midY, -2.4 + w(3, 4), tipY + 3.6);
    q.quadraticCurveTo(0, tipY, 2.4 + w(4, 4), tipY + 3.6);
    q.quadraticCurveTo(leadW * 0.55 + w(5, 2), midY, leadW + w(6, 0), leadBase + 1);
    q.closePath();
  };
}

// Tilly: tall yellow hex pencil with wood cone, big graphite tip and a diagonal teal band.
function drawTilly(c, look, body, p, detail, time, opts) {
  const finish = PENCIL_FINISH[(look && look.finish) || 'honey'] || PENCIL_FINISH.honey;
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const band = look && look.sleeve ? (ERASER_SLEEVE[look.sleeve] || null) : null;
  const bandCol = TEAL, bandLo = TEAL_LO, bandHi = TEAL_HI;
  const half = body.half;
  const top = body.top;
  const crown = body.crown;
  const bottom = body.bottom;
  const hip = body.hip;
  const foot = body.foot;
  const leadBase = body.wood;
  const leadW = Math.max(5.5, half * 0.3);
  const faceY = PENCIL_FACE;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const hands = handPoints('pencil', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.15, 16);

  // Back arm, then legs, then the body: the spec's draw order.
  armTo(c, 'pencil', hands.left, -1, body, faceY, detail, gloves);
  legTo(c, hip, bottom - 2, feetPose.left, -1, detail, shoes, time, TEAL);
  legTo(c, hip, bottom - 2, feetPose.right, 1, detail, shoes, time, TEAL);

  // Paint body: hand-cut, slightly irregular, golden yellow with grain and hatch.
  const rawBody = tillyBodyPts(body);
  const bodyPts = wobblePts(rawBody, 1.2, 11);
  const bodyBuild = (q) => pathSmooth(q, bodyPts, true);
  const bodyBox = [-half - 6, top - 3, half * 2 + 12, bottom - top + 9];
  crayonShape(c, bodyPts, finish.mid, {
    smooth: true, weight: 0, hi: finish.hi, lo: finish.lo, hatch: finish.lo,
    bbox: bodyBox, seed: 11, grainAlpha: 0.62, hatchAlpha: 0.3, hatchSpacing: 6.6,
  });
  // The gently tapered six-sided lacquer barrel: one faint facet shoulder line.
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(half - 13, top + 2);
      q.quadraticCurveTo(half, top + 5, half - 1, top + 16);
    }, 1.6, INK, 0.18);
  }

  // Wide teal band wrapping diagonally from low left up to mid right, clipped to the body.
  const leftTop = bottom - 20;
  const rightTop = bottom - 42;
  const bandH = 17;
  const bandPts = wobblePts([
    [-half - 8, leftTop], [0, (leftTop + rightTop) / 2 - 1.5], [half + 8, rightTop],
    [half + 8, rightTop + bandH], [0, (leftTop + rightTop) / 2 + bandH - 1.0], [-half - 8, leftTop + bandH],
  ], 0.9, 17);
  c.save();
  c.beginPath(); bodyBuild(c); c.clip();
  const bandBuild = (q) => pathPoly(q, bandPts, true);
  crayonPatch(c, bandBuild, bandCol, bodyBox, { hi: bandHi, lo: bandLo, hatch: bandLo, seed: 17, grainAlpha: 0.6 });
  sketchStroke(c, (q) => { q.moveTo(-half - 8, leftTop); q.quadraticCurveTo(0, (leftTop + rightTop) / 2 - 1.5, half + 8, rightTop); }, 2.2, INK, 0.75);
  sketchStroke(c, (q) => { q.moveTo(-half - 8, leftTop + bandH); q.quadraticCurveTo(0, (leftTop + rightTop) / 2 + bandH - 1.0, half + 8, rightTop + bandH); }, 2.2, INK, 0.75);
  c.restore();

  // Body outline, sketchy and slightly darker at pressure points.
  sketchStroke(c, bodyBuild, OUTLINE, INK);

  // Mechanical clip for the Clicker body.
  if (body.clip) {
    inked(c, (q) => rrectPath(q, half - 2.5, top + 14, 6.2, 38, 3.0), FERRULE, 2.6);
    facet(c, (q) => q.rect(half + 0.8, top + 17, 1.6, 31), '#8B97A8');
  }

  pencilMaterialDetails(c, half, detail, time, !!(opts && (opts.reduceMotion || opts.reduce)));

  // Sharpened wood cone with a scalloped paint edge.
  const cone = coneBuild(half, top, leadBase, leadW, 21);
  c.beginPath(); cone(c);
  c.fillStyle = WOOD; c.fill();
  c.save();
  c.beginPath(); cone(c);
  c.clip();
  const coneBox = [-half - 4, leadBase - 2, half * 2 + 8, top - leadBase + 12];
  // Lit left plane, shadowed right plane, then grain and hatch.
  c.globalAlpha *= 0.65;
  c.fillStyle = WOOD_HI;
  c.beginPath();
  c.moveTo(-half - 2, top - 2);
  c.lineTo(-leadW - 1, leadBase);
  c.lineTo(-leadW * 0.15, leadBase);
  c.lineTo(-half * 0.1, top - 2);
  c.closePath(); c.fill();
  c.globalAlpha = (c.globalAlpha / 0.65) * 0.5;
  c.fillStyle = WOOD_LO;
  c.beginPath();
  c.moveTo(half + 2, top - 2);
  c.lineTo(leadW + 1, leadBase);
  c.lineTo(leadW * 0.15, leadBase);
  c.lineTo(half * 0.1, top - 2);
  c.closePath(); c.fill();
  c.globalAlpha = c.globalAlpha / 0.5;
  const pat = grainPattern(c);
  if (pat) {
    c.save();
    c.globalAlpha *= 0.55;
    c.fillStyle = pat;
    c.fillRect(coneBox[0], coneBox[1], coneBox[2], coneBox[3]);
    c.restore();
  }
  c.restore();
  sketchStroke(c, cone, OUTLINE, INK);

  if (p.smearTips) {
    for (let i = 1; i <= 2; i++) {
      c.save();
      c.globalAlpha *= 0.22;
      facet(c, (q) => {
        q.moveTo(-4, leadBase);
        q.quadraticCurveTo(i * 10, leadBase - 12, i * 15, crown + i * 4);
        q.quadraticCurveTo(4, leadBase - 4, 4, leadBase);
      }, GRAPHITE);
      c.restore();
    }
  }

  // Big dark graphite tip.
  const lead = leadBuild(leadW, leadBase, crown, 27);
  c.beginPath(); lead(c);
  c.fillStyle = GRAPHITE; c.fill();
  c.save();
  c.beginPath(); lead(c); c.clip();
  // Lighter crayon streak on the left of the lead.
  facet(c, (q) => {
    q.moveTo(-leadW * 0.82, leadBase);
    q.lineTo(-2.2, crown + 3.4);
    q.lineTo(-0.6, crown + 3.4);
    q.lineTo(-leadW * 0.18, leadBase);
    q.closePath();
  }, GRAPHITE_HI);
  const leadPat = grainPattern(c);
  if (leadPat) {
    c.save();
    c.globalAlpha *= 0.5;
    c.fillStyle = leadPat;
    c.fillRect(-leadW - 2, crown - 2, leadW * 2 + 4, leadBase - crown + 5);
    c.restore();
  }
  c.restore();
  sketchStroke(c, lead, 4.2, INK);

  if (!p.smear) {
    face(c, 'pencil', p, look, detail, body);
    accessories(c, 'pencil', look, body, detail, time);
  }

  // The front arm comes last so the hand always reads against the body.
  armTo(c, 'pencil', hands.right, 1, body, faceY, detail, gloves);
}

function moBodyPts(b) {
  const half = b.half, top = b.crown, bottom = b.bottom;
  const r = Math.min(b.radius || 14, half * 0.5, (bottom - top) * 0.3);
  return [
    [-half + r, top + 0.5],
    [-half * 0.25, top - 1.4],
    [half * 0.3, top + 0.4],
    [half - r * 0.7, top + 2],
    [half - 0.5, top + r * 0.72],
    [half + 1.6, top + (bottom - top) * 0.46],
    [half - 0.8, bottom - r * 0.7],
    [half - r * 0.5, bottom - 1.5],
    [half * 0.25, bottom + 1.2],
    [-half * 0.3, bottom + 0.6],
    [-half + r * 0.55, bottom - 1.8],
    [-half + 0.2, bottom - r * 0.8],
    [-half - 1.4, top + (bottom - top) * 0.5],
    [-half + 0.6, top + r * 0.65],
  ];
}

// Two folded triangular corner flaps sticking up from the top of the eraser: cream outside, pink
// inside (like the cat-ear corners on the reference sheet).
function moFlap(c, side, half, top, b, detail) {
  const e = b.ear ?? 1;
  const seed = 31 + (side > 0 ? 7 : 0);
  const basePts = side < 0
    ? [[-half + 14, top + 3], [-half + 1, top - 3], [-half - 3, top - 17 * e], [-half - 17 * e, top + 1], [-half - 3, top + 10]]
    : [[half - 14, top + 3], [half - 1, top - 3], [half + 3, top - 17 * e], [half + 17 * e, top + 1], [half + 3, top + 10]];
  const pts = wobblePts(basePts, 1.0, seed);
  const box = [side < 0 ? -half - 19 * e : half - 15, top - 19 * e, 34 * e + 14, 28 * e + 10];
  crayonShape(c, pts, RUBBER_HI, {
    smooth: false, sharp: true, weight: 3.6, hi: '#FFF9EC', lo: '#D9C6A2', hatch: '#C9A77E',
    bbox: box, seed, grainAlpha: 0.45, hatchAlpha: 0.22,
  });
  // Pink inside of the flap, a smaller triangle centred in the folded corner.
  const cx = side * (half - 2);
  const cy = top - 3;
  const inner = pts.slice(0, 4).map((pt) => [cx + (pt[0] - cx) * 0.68, cy + (pt[1] - cy) * 0.68]);
  c.beginPath(); pathPoly(c, inner, true);
  c.fillStyle = RUBBER_PINK;
  c.fill();
  sketchStroke(c, (q) => pathPoly(q, inner, true), 1.8, INK, 0.6);
  if (detail >= 2) detailLine(c, (q) => { q.moveTo(side * (half - 6), top - 2); q.lineTo(side * (half - 3), top - 9); }, 1.4, RUBBER_PINK_LO, 0.7);
}

// Mo: short wide cream block eraser with a pink top section and a horizontal teal band.
function drawMo(c, look, body, p, detail, time, opts) {
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const sleeve = ERASER_SLEEVE[(look && look.sleeve) || 'pearl'] || ERASER_SLEEVE.pearl;
  const half = body.half;
  const top = body.crown;
  const bottom = body.bottom;
  const hip = body.hip;
  const foot = body.foot;
  const faceY = eraserFaceY(body);
  const bandTop = eraserBandTop(body);
  const bandH = 19;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const hands = handPoints('eraser', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.16, 14);

  // Folded corner flaps sit behind the body so their bases tuck under the top edge.
  moFlap(c, -1, half, top, body, detail);
  moFlap(c, 1, half, top, body, detail);

  armTo(c, 'eraser', hands.left, -1, body, faceY, detail, gloves);
  legTo(c, hip, bottom - 2, feetPose.left, -1, detail, shoes, time, RUBBER_PINK);
  legTo(c, hip, bottom - 2, feetPose.right, 1, detail, shoes, time, RUBBER_PINK);

  // Mo's signature soft, slightly lopsided rubber block.
  const bodyPts = wobblePts(moBodyPts(body), 1.3, 23);
  const bodyBuild = (q) => pathSmooth(q, bodyPts, true);
  const bodyBox = [-half - 6, top - 4, half * 2 + 12, bottom - top + 10];
  crayonShape(c, bodyPts, RUBBER, {
    smooth: true, weight: 0, hi: RUBBER_HI, lo: RUBBER_LO, hatch: '#C9A77E',
    bbox: bodyBox, seed: 23, grainAlpha: 0.6, hatchAlpha: 0.24, hatchSpacing: 6.8,
  });

  c.save();
  c.beginPath(); bodyBuild(c); c.clip();

  // Pink top section: the top quarter of the block, with a hand-coloured wavy lower edge.
  const pinkBottom = top + 25;
  const pinkPts = [[-half - 6, top - 6], [half + 6, top - 6], [half + 6, pinkBottom - 1]];
  for (let i = 5; i >= 0; i--) {
    const x = -half + (i / 5) * half * 2;
    pinkPts.push([x, pinkBottom + (hash01(i, 37, 0) - 0.5) * 6]);
  }
  pinkPts.push([-half - 6, pinkBottom - 1]);
  const pinkBuild = (q) => pathSmooth(q, wobblePts(pinkPts, 0.9, 37), true);
  crayonPatch(c, pinkBuild, RUBBER_PINK, bodyBox, {
    hi: RUBBER_PINK_HI, lo: RUBBER_PINK_LO, hatch: RUBBER_PINK_LO,
    seed: 37, grainAlpha: 0.55,
  });

  // Wide horizontal teal band across the middle, wrapping edge to edge.
  const bandPts = wobblePts([
    [-half - 6, bandTop + 0.4], [-half * 0.3, bandTop - 1.2], [half * 0.3, bandTop + 1.0], [half + 6, bandTop - 0.4],
    [half + 6, bandTop + bandH + 0.6], [half * 0.3, bandTop + bandH - 0.8], [-half * 0.3, bandTop + bandH + 1.0], [-half - 6, bandTop + bandH - 0.6],
  ], 0.9, 43);
  const bandBuild = (q) => pathSmooth(q, bandPts, true);
  crayonPatch(c, bandBuild, sleeve.mid, bodyBox, {
    hi: sleeve.hi, lo: sleeve.lo, hatch: sleeve.lo, seed: 43, grainAlpha: 0.6, hatchAlpha: 0.28,
  });
  sketchStroke(c, (q) => { q.moveTo(-half - 6, bandTop + 0.4); q.quadraticCurveTo(0, bandTop + 0.4, half + 6, bandTop - 0.4); }, 2.2, INK, 0.7);
  sketchStroke(c, (q) => { q.moveTo(-half - 6, bandTop + bandH - 0.6); q.quadraticCurveTo(0, bandTop + bandH, half + 6, bandTop + bandH + 0.6); }, 2.2, INK, 0.7);

  // Soft unified shading on the right, lighter stripe on the left.
  const base = c.globalAlpha;
  c.globalAlpha = base * 0.16;
  c.fillStyle = '#6B4A2E';
  c.fillRect(half * 0.66, top - 4, half * 0.5 + 6, bottom - top + 10);
  c.globalAlpha = base * 0.3;
  c.fillStyle = '#FFF8E8';
  c.fillRect(-half * 0.84, top + 5, half * 0.15, bottom - top - 26);
  c.restore();

  // Body outline, plus a shoulder sketch line for the soft top corner.
  sketchStroke(c, bodyBuild, OUTLINE, INK);
  if (detail >= 2) {
    // Mo's signature soft, slightly lopsided rubber block: a light shoulder crease at the top right.
    detailLine(c, (q) => {
      const qx = half - 20, qy = top + 2;
      q.moveTo(qx, qy);
      q.quadraticCurveTo(half - 7, top + 4, half, top + 25);
    }, 1.5, INK, 0.16);
  }

  rubberMaterialDetails(c, half, detail, opts.rubs);

  if (!p.smear) {
    face(c, 'eraser', p, look, detail, body);
    accessories(c, 'eraser', look, body, detail, time);
  }

  armTo(c, 'eraser', hands.right, 1, body, faceY, detail, gloves);
}

/* ------------------------------------------------------------------ limbs, hands, feet */
function shoulderOf(kind, body, faceY) {
  return kind === 'eraser'
    ? { x: body.half * 0.92, y: faceY + 26 }
    : { x: body.half * 0.92, y: faceY + 32 };
}

function handPoints(kind, p, lean, detail) {
  const rest = REST_HAND[kind];
  const toPoint = (clipX, clipY, side) => {
    const dx = num(clipX, side * CLIP_REST.x) - side * CLIP_REST.x;
    const dy = num(clipY, CLIP_REST.y) - CLIP_REST.y;
    return { x: side * rest.x + dx + lean * 0.5, y: rest.y + dy };
  };
  let left = kind === 'eraser'
    ? { x: -rest.x + (num(p.handLx, -CLIP_REST.x) + CLIP_REST.x), y: rest.y + (num(p.handLy, CLIP_REST.y) - CLIP_REST.y) }
    : toPoint(p.handLx, p.handLy, -1);
  let right = kind === 'eraser'
    ? { x: rest.x + (num(p.handRx, CLIP_REST.x) - CLIP_REST.x), y: rest.y + (num(p.handRy, CLIP_REST.y) - CLIP_REST.y) }
    : toPoint(p.handRx, p.handRy, 1);
  const lift = clamp(num(p.armLift, 0), -1, 1);
  if (lift) {
    left = { x: left.x - 4 * lift, y: left.y - 34 * lift };
    right = { x: right.x + 4 * lift, y: right.y - 34 * lift };
  }
  const tool = clamp(num(p.tool, 0), 0, 1);
  if (tool) right = { x: right.x + 14 * tool, y: right.y + 8 * tool };
  return {
    left: { ...left, shape: p.handL || 'fist' },
    right: { ...right, shape: p.handR || 'fist' },
  };
}

function footPoints(p, footX, stride) {
  const walk = clamp(num(p.walk, 0), 0, 1);
  const phase = num(p.stepPhase, 0);
  const amp = walk * stride * 0.6;
  const leftLift = Math.max(0, Math.sin(phase)) * amp;
  const rightLift = Math.max(0, Math.sin(phase + Math.PI)) * amp;
  const leftSwing = Math.cos(phase) * walk * 5;
  const rightSwing = Math.cos(phase + Math.PI) * walk * 5;
  return {
    left: { x: -footX + leftSwing + num(p.footL, 0), y: -leftLift },
    right: { x: footX + rightSwing + num(p.footR, 0), y: -rightLift },
  };
}

// Thin dark-brown crayon legs ending in canvas sneakers.
function legTo(c, hipX, hipY, foot, side, detail, style = 'classic', time = 0, colour) {
  const x0 = side * hipX;
  const y0 = hipY;
  const x1 = foot.x;
  const y1 = foot.y - 12.5;
  const cx = (x0 + x1) / 2 - side * 3.2;
  const cy = (y0 + y1) / 2 + (foot.y < -1 ? -3 : 0);
  limbArc(c, x0, y0, cx, cy, x1, y1, 6.0, undefined, 7 + side);
  shoe(c, foot.x, foot.y, side, colour, detail, style, time);
}

// Thin dark-brown crayon arms ending in big cream-white cartoon gloves.
function armTo(c, kind, hand, side, body, faceY, detail, style = 'white') {
  const shoulder = shoulderOf(kind, body, faceY);
  const sx = side * shoulder.x;
  const sy = shoulder.y;
  const dx = hand.x - sx;
  const dy = hand.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = side * clamp(11 - len * 0.05, 3, 11);
  const mx = (sx + hand.x) / 2 - (dy / len) * bend;
  const my = (sy + hand.y) / 2 + (dx / len) * bend;
  limbArc(c, sx, sy, mx, my, hand.x, hand.y, 6.2, undefined, 5 + side);
  const angle = clamp(Math.atan2(dx, -dy) * 0.3, -0.45, 0.45);
  glove(c, hand.x, hand.y, angle, hand.shape, detail, kind === 'eraser' ? 1.08 : 1.12, style);
}

/* ------------------------------------------------------------------ accents, tool doodles, bursts */
// Three short yellow (Tilly) or pink (Mo) accent strokes beside the head on cheer / action frames.
function accentMarks(c, kind, body, p, detail, time) {
  if (detail < 2) return;
  const half = body.half;
  const col = kind === 'eraser' ? RUBBER_PINK : '#F0B23A';
  const side = kind === 'eraser' ? 1 : -1;
  const cx = side < 0 ? -half - 12 : half + 14;
  const cy = kind === 'eraser' ? body.crown - 6 : body.crown + 34;
  const wave = Math.sin(time * 6) * 1.2;
  const baseAng = side < 0 ? -2.25 : -0.9;
  for (let i = -1; i <= 1; i++) {
    const a = baseAng + i * 0.42;
    const r0 = 4 + Math.abs(i) * 1.2;
    const r1 = 15 - Math.abs(i) * 2.2;
    const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 + wave;
    const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 + wave;
    crayonLine(c, [[x0, y0], [x1, y1]], { width: 3.6, colour: col, amp: 0.8, seed: 101 + i, smooth: false });
  }
}

// The draw / rub action doodles: a dark scribble line under Tilly's pencil; dust puffs and effort
// strokes for Mo rubbing the floor.
function toolEffect(c, kind, body, p, detail, time) {
  if (p.tool < 0.15 || detail < 2) return;
  const half = body.half;
  if (kind === 'pencil') {
    const y = -2.5;
    const x0 = 4;
    const x1 = half + 30;
    const n = 7;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([x0 + (x1 - x0) * t, y + (i % 2 ? -2.6 : 1.6) + (hash01(i, 91, 0) - 0.5) * 1.6]);
    }
    crayonLine(c, pts, { width: 4.0, colour: '#2E221C', amp: 0.6, seed: 91, smooth: false });
    crayonLine(c, [[x0 + 6, y + 4.2], [x0 + 22, y + 3.6], [x0 + 34, y + 4.4]], { width: 2.0, colour: '#5A4638', amp: 0.8, seed: 92, smooth: false });
  } else {
    const hx = half * 0.5;
    const hy = -16;
    for (let i = 0; i < 4; i++) {
      const a = hash01(i, 93, 0);
      const dx = hx + i * 6.4 + a * 2.4;
      const dy = hy - i * 1.6 - a * 2.2 + Math.sin(time * 5 + i) * 0.8;
      const r = 2.2 + i * 0.6;
      facet(c, (q) => q.arc(dx, dy, r, 0, TAU), '#EFE1C4');
      sketchStroke(c, (q) => q.arc(dx, dy, r, 0, TAU), 1.5, INK, 0.55);
    }
    for (let i = 0; i < 3; i++) {
      const x = hx - 12 - i * 2.2;
      const y = hy + 6 + i * 5.6;
      crayonLine(c, [[x, y], [x - 5.6, y - 4.2]], { width: 2.5, colour: RUBBER_PINK, amp: 0.6, seed: 95 + i, smooth: false });
    }
  }
}

/* ------------------------------------------------------------------ accessories (unchanged IDs) */
function accessories(c, kind, look, body, detail, time) {
  if (!look) return;
  if (look.decal && look.decal !== 'none') sticker(c, look.decal, 0, body.decal, detail, null);
  if (look.topper && look.topper !== 'none') topper(c, kind, look.topper, 0, body.crown, detail, time);
}

/* ------------------------------------------------------------------ material signatures */
// Kept by name: tests and the phone preview look for these two signatures.
function pencilMaterialDetails(c, half, detail, time, reduce) {
  if (detail < 2) return;
  c.save();
  // One quiet lacquer streak down the left of the barrel; it never moves off the body.
  c.globalAlpha = reduce ? 0.2 : 0.2 + Math.sin(time * 2.2) * 0.04;
  c.fillStyle = '#FFF0C2';
  c.beginPath();
  rrectPath(c, -half * 0.52, -118, Math.max(3.2, half * 0.16), 56, 2.4);
  c.fill();
  c.restore();
  if (detail >= 3) {
    // A couple of short wax flecks near the edge.
    detailLine(c, (q) => {
      q.moveTo(half * 0.3, -112); q.lineTo(half * 0.34, -104);
      q.moveTo(half * 0.26, -96); q.lineTo(half * 0.3, -88);
    }, 1.3, '#B8791A', 0.35);
  }
}

function rubberMaterialDetails(c, half, detail, rubs) {
  if (detail < 2) return;
  c.save();
  c.globalAlpha = 0.22 + Math.min(0.18, (rubs || 0) * 0.01);
  c.fillStyle = RUBBER_LO;
  c.beginPath();
  c.ellipse(half * 0.72, -98, 4.6, 2.2, -0.5, 0, TAU);
  c.fill();
  // A few rubber crumbs near the lower corner.
  c.fillStyle = '#D8BF96';
  for (let i = 0; i < 3; i++) c.fillRect(-half * 0.5 + i * 4.2, -22.4 - (i % 2) * 1.4, 1.8, 1.4);
  c.restore();
}

/* ------------------------------------------------------------------ poses and expressions */
function poseOf(a = {}) {
  const expression = a.expression || 'idle';
  const eyes = a.eyes || EYES_FOR[expression] || 'dot';
  return {
    bodyY: num(a.bodyY, 0),
    squash: num(a.squash, 0),
    stretch: num(a.stretch, 0),
    lean: num(a.lean, 0),
    handLx: a.handLx,
    handLy: a.handLy,
    handRx: a.handRx,
    handRy: a.handRy,
    footL: num(a.footL, 0),
    footR: num(a.footR, 0),
    handL: a.handL || 'fist',
    handR: a.handR || 'fist',
    mouth: MOUTH_ALIAS[a.mouth] || (a.mouth === 'neutral' ? null : MOUTH_FOR[expression]) || 'grin',
    brow: a.brow || BROW_FOR[expression] || null,
    blink: !!a.blink,
    wink: !!a.wink || expression === 'wink',
    eyes,
    smear: !!a.smear,
    smearTips: !!a.smearTips,
    crumbs: !!a.crumbs,
    burst: a.burst || null,
    cheer: clamp(num(a.cheer, 0), 0, 1),
    ghost: clamp(num(a.ghost, 0), 0, 1),
    shake: clamp(num(a.shake, 0), 0, 1),
    lookX: num(a.lookX, 0),
    lookY: num(a.lookY, 0),
    armLift: num(a.armLift, 0),
    tool: num(a.tool, 0),
    walk: num(a.walk, 0),
    stepPhase: num(a.stepPhase, 0),
    expression,
  };
}

// Three seeded boiling offsets, swapped eight times a second. One unit at most.
const BOIL = Object.freeze([[0, 0], [0.7, -0.6], [-0.6, 0.5]]);

function detailFor(c, kind) {
  let sy = 0;
  try {
    if (c.getTransform) {
      const m = c.getTransform();
      sy = Math.abs(m.d || m.a || 0);
    }
  } catch (e) { sy = 0; }
  const px = CHAR_HEIGHT[kind] * (sy || 1);
  return px >= 64 ? 3 : px >= 32 ? 2 : 1;
}

export function drawCharacter(c, kind, look, a = {}, opts = {}) {
  const body = bodyOf(kind, look);
  const detail = opts.detail || detailFor(c, kind);
  const time = opts.time || 0;
  const reduce = !!(opts.reduceMotion || opts.reduce);
  const p = poseOf(a);
  const boilIdx = reduce ? 0 : (Math.floor(time * 8) % BOIL.length + BOIL.length) % BOIL.length;
  setSketchFrame(boilIdx);

  c.save();
  // Hand-drawn hatch shadow on the ground, never a blur.
  if (opts.shadow !== false) {
    c.save();
    c.globalAlpha = 0.5;
    groundHatch(c, body.half);
    c.restore();
  }

  if (opts.trail) drawTrail(c, kind, look, time, opts);

  const boil = BOIL[boilIdx];
  c.translate(boil[0], boil[1]);

  // Squash and stretch around the feet, then the lean, then the hop offset.
  const sq = clamp(p.squash, -0.5, 0.5);
  const st = clamp(p.stretch, -0.5, 0.5);
  c.translate(0, p.bodyY);
  c.rotate((clamp(p.lean, -35, 35) * Math.PI) / 180);
  c.scale(1 + (sq - st) * 0.5, 1 + (st - sq) * 0.5);

  if (p.shake && !reduce) {
    const s = Math.sin(time * 57) * p.shake * 1.6;
    c.translate(s, Math.cos(time * 71) * p.shake * 0.8);
  }

  if (p.ghost) c.globalAlpha *= 1 - p.ghost * 0.5;

  if (kind === 'eraser') drawMo(c, look, body, p, detail, time, opts);
  else drawTilly(c, look, body, p, detail, time, opts);

  if (p.tool > 0.15 && !p.smear) toolEffect(c, kind, body, p, detail, time);
  if ((p.expression === 'cheer' || p.cheer > 0.6 || p.burst) && detail >= 2) accentMarks(c, kind, body, p, detail, time);
  if (p.burst) burstBits(c, kind, p, detail, time);
  c.restore();
}

// Shavings and crumbs thrown out on a jump or an erase frame.
function burstBits(c, kind, p, detail, time) {
  if (detail < 2) return;
  const bits = kind === 'eraser' ? 5 : 4;
  for (let i = 0; i < bits; i++) {
    const t = (time * 3 + i * 0.27) % 1;
    const side = i % 2 ? 1 : -1;
    const x = side * (18 + t * 22);
    const y = -10 - Math.sin(t * Math.PI) * 26;
    c.save();
    c.globalAlpha *= 1 - t;
    facet(c, (q) => q.arc(x, y, 2.4 + (i % 3), 0, TAU), kind === 'eraser' ? RUBBER_PINK_LO : WOOD_LO);
    c.restore();
  }
}

export function drawPortrait(ctx, kind, look, w, h, a = {}, opts = {}) {
  const body = bodyOf(kind, look);
  const height = Math.abs(body.crown) + 18;
  const halfW = Math.max(body.half, REST_HAND[kind].x) + 34;
  const scale = Math.min((w - 12) / (halfW * 2), (h - 10) / height);
  ctx.save();
  ctx.translate(w / 2, (h + height * scale) / 2 - 4);
  ctx.scale(scale, scale);
  ctx.translate(0, -2);
  drawCharacter(ctx, kind, look, { expression: a.expression || 'idle', ...a }, {
    ...opts,
    detail: opts.detail || 3,
  });
  ctx.restore();
}
