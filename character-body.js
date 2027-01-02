// character-body.js — body geometry, limb joints, corner flaps and accessories for the cast.
// Body silhouettes, cones, limbs and flaps live here; characters.js paints the two leads.
import { TOOL_ANCHORS } from './theme.js';
import {
  INK, WOOD, WOOD_LO, WOOD_HI, GRAPHITE, RUBBER, RUBBER_HI, RUBBER_PINK, RUBBER_PINK_LO,
  clamp, num, inked, facet, detailLine, rrectPath, pathPoly, pathSmooth, wobblePts, limbArc,
  crayonShape, crayonPatch, sketchStroke, hash01, sketchFrame,
} from './character-kit.js';
import { sticker, topper } from './character-wardrobe.js';
import { glove, shoe } from './character-outfits.js';

/* ------------------------------------------------------------------ geometry: faces and bodies */
const FACE_Y = { pencil: -104, eraser: -82 };
const REST_HAND = {
  pencil: { x: 56, y: -56 },
  eraser: { x: 62, y: -48 },
};
const CLIP_REST = { x: 56, y: -56 };

// Each body has its own silhouette. Values are local units, feet at y = 0, up the negative y axis.
// `crown` is the top of the paint / pink section, `top` the paint top, `wood` the lead base.
const PENCIL_BODIES = {
  hb: { label: 'Hex', half: 34, width: 34, crown: -185, top: -136, wood: -164, decal: -80, hip: 12, foot: 22, bottom: -40, halfBottom: 31 },
  mech: { label: 'Clicker', half: 24, width: 24, crown: -176, top: -132, wood: -154, decal: -78, hip: 11, foot: 20, bottom: -38, halfBottom: 22, clip: true },
  carpenter: { label: 'Flat', half: 31, width: 31, crown: -182, top: -134, wood: -158, decal: -79, hip: 13, foot: 24, bottom: -40, halfBottom: 29, flat: true },
  colour: { label: 'Crayon', half: 30, width: 30, crown: -168, top: -128, wood: -146, decal: -81, hip: 12, foot: 23, bottom: -40, halfBottom: 28, blunt: true },
  charcoal: { label: 'Charcoal', half: 28, width: 28, crown: -174, top: -130, wood: -150, decal: -80, hip: 12, foot: 22, bottom: -40, halfBottom: 26, blunt: true },
  redEditor: { label: 'Editor', half: 25, width: 25, crown: -184, top: -136, wood: -160, decal: -82, hip: 11, foot: 20, bottom: -40, halfBottom: 23 },
  artist: { label: 'Artist', half: 23, width: 23, crown: -180, top: -132, wood: -156, decal: -78, hip: 11, foot: 19, bottom: -38, halfBottom: 21 },
  gold: { label: 'Gold', half: 27, width: 27, crown: -185, top: -137, wood: -161, decal: -80, hip: 12, foot: 22, bottom: -40, halfBottom: 25 },
};

const ERASER_BODIES = {
  school: { label: 'Block', half: 40, width: 40, crown: -140, bottom: -38, decal: -54, hip: 15, foot: 21, radius: 5, ear: 1 },
  vinyl: { label: 'Snowslab', half: 43, width: 43, crown: -136, bottom: -36, decal: -53, hip: 16, foot: 22, radius: 5, ear: 0.85 },
  kneaded: { label: 'Dough', half: 42, width: 42, crown: -136, bottom: -38, decal: -54, hip: 16, foot: 22, radius: 13, ear: 0.55 },
  charcoal: { label: 'Night', half: 35, width: 35, crown: -144, bottom: -38, decal: -55, hip: 14, foot: 19, radius: 5, ear: 1.05 },
  chalk: { label: 'Board', half: 47, width: 47, crown: -132, bottom: -36, decal: -52, hip: 17, foot: 24, radius: 5, ear: 0.9 },
  ink: { label: 'Duo', half: 39, width: 39, crown: -142, bottom: -38, decal: -55, hip: 15, foot: 20, radius: 6, ear: 0.95 },
};

export const BODIES = Object.freeze({
  pencil: Object.freeze(PENCIL_BODIES),
  eraser: Object.freeze(ERASER_BODIES),
});

const PENCIL_FACE = FACE_Y.pencil;

function eraserFaceY(body) { return body.crown + 42; }
function eraserBandTop(body) { return body.crown + Math.min(72, (body.bottom - body.crown) * 0.69); }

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


/* ------------------------------------------------------------------ the two leads */
function tillyBodyPts(b) {
  const half = b.half, top = b.top, bottom = b.bottom;
  const hb = b.halfBottom || half * 0.94;
  return [
    [-hb + 2, top + 2],
    [-half - 0.6, top + 26],
    [-half + 0.6, top + (bottom - top) * 0.55],
    [-half + 1.4, bottom - 16],
    [-hb + 3.6, bottom - 3.2],
    [-hb * 0.45, bottom + 0.8],
    [hb * 0.45, bottom + 0.8],
    [hb - 3.6, bottom - 3.2],
    [half - 1.4, bottom - 16],
    [half - 0.6, top + (bottom - top) * 0.55],
    [half + 0.6, top + 26],
    [hb - 2, top + 2],
    [hb * 0.4, top - 0.4],
    [-hb * 0.4, top - 0.4],
  ];
}

// Wide wood cone with straight tapering sides and a deep scalloped paint edge at the base.
function coneBuild(half, top, leadBase, leadW, seed) {
  const f = sketchFrame();
  const w = (i, k) => (hash01(i + k, seed, f) - 0.5) * 1.1;
  return (q) => {
    q.moveTo(-half - 0.6 + w(1, 0), top - 1);
    q.lineTo(-leadW + w(4, 4), leadBase);
    q.lineTo(leadW + w(5, 4), leadBase);
    q.lineTo(half + 0.6 + w(2, 0), top - 1);
    const sc = 4;
    const span = half * 2 + 1.2;
    for (let i = 0; i < sc; i++) {
      const x1 = half + 0.6 - ((i + 1) / sc) * span;
      const xm = half + 0.6 - ((i + 0.5) / sc) * span;
      q.quadraticCurveTo(xm + w(i, 8), top + 10.2 + w(i, 9) * 1.6, x1, top - 1 + w(i, 10));
    }
    q.closePath();
  };
}

// Bold triangular graphite wedge. Its sides continue the cone's straight taper to the point, so the
// point is rounded only at the very tip.
function leadBuild(leadW, leadBase, crown, seed) {
  const f = sketchFrame();
  const w = (i, k) => (hash01(i + k, seed, f) - 0.5) * 0.8;
  const tipY = crown;
  return (q) => {
    q.moveTo(-leadW + w(1, 0), leadBase + 0.5);
    q.lineTo(-2.0 + w(3, 4), tipY + 2.2);
    q.quadraticCurveTo(0, tipY, 2.0 + w(4, 4), tipY + 2.2);
    q.lineTo(leadW + w(6, 0), leadBase + 0.5);
    q.quadraticCurveTo(0, leadBase - 3.0, -leadW + w(1, 0), leadBase + 0.5);
    q.closePath();
  };
}

// A block eraser: taller than wide, straight sides, a fairly flat bottom and only slightly rounded
// corners.
function moBodyPts(b) {
  const half = b.half, top = b.crown, bottom = b.bottom;
  const r = Math.min(b.radius || 11, half * 0.45, (bottom - top) * 0.2);
  const midY = top + (bottom - top) * 0.52;
  return [
    [-half + r, top + 0.2],
    [-half * 0.3, top - 0.8],
    [half * 0.3, top + 0.2],
    [half - r, top + 1.2],
    [half - r * 0.25, top + r * 0.95],
    [half + 0.2, top + r * 2.4],
    [half + 0.6, midY],
    [half + 0.1, bottom - r * 2.1],
    [half - r * 0.4, bottom - r * 0.7],
    [half - r, bottom - 0.4],
    [half * 0.3, bottom + 0.8],
    [-half * 0.3, bottom + 0.6],
    [-half + r, bottom - 0.8],
    [-half + r * 0.4, bottom - r * 0.75],
    [-half - 0.1, bottom - r * 2.1],
    [-half - 0.6, midY],
    [-half - 0.2, top + r * 2.4],
    [-half + r * 0.25, top + r * 0.95],
  ];
}

// Two thick folded corner flaps over the top corners of the block, traced from the reference sheet:
// the base runs along the top edge (about 42% of the head width, from mid-head out to just past the
// corner), the outer corner droops about 15% of the head width down the side, and the apex sits about
// 34% of the head width above the top edge, inboard of the outer corner. All offsets scale with the
// head, never in fixed pixels. A soft pink hatched sliver runs along the inner edge, and a fold line
// runs along that diagonal.
function moFlap(c, side, half, top, b, detail) {
  const e = b.ear ?? 1;
  const seed = 31 + (side > 0 ? 7 : 0);
  const s = side;
  // Traced from the reference sheet: a wide folded corner that leans outward, with the apex up
  // and inboard of the outer corner, and the outer corner drooping over the side of the head.
  const C = [s * half * 0.42, top];                     // inner base corner, against the head top edge
  const D = [s * half * 1.26, top + half * 0.29 * e];   // outer droop corner, over the head side
  const B = [s * half * 0.55, top - half * 0.337 * e];  // apex, up and inboard
  const pts = wobblePts([C, D, B], 0.9, seed);
  const xs = pts.map((pt) => pt[0]);
  const ys = pts.map((pt) => pt[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const maxX = Math.max(...xs), maxY = Math.max(...ys);
  const box = [minX - 3, minY - 3, maxX - minX + 6, maxY - minY + 6];
  // Mostly cream fill, a little crayon hatch, thick dark-brown outline.
  crayonShape(c, pts, RUBBER, {
    smooth: false, sharp: true, weight: 4.0, hi: RUBBER_HI, lo: '#D9C6A2', hatch: '#C9A77E',
    bbox: box, seed, grainAlpha: 0.34, hatchAlpha: 0.2, hatchSpacing: 8,
  });
  // Soft pink hatched sliver along the inner edge (C toward B), inside the triangle.
  const ex = B[0] - C[0], ey = B[1] - C[1];
  const el = Math.hypot(ex, ey) || 1;
  let nx = -ey / el, ny = ex / el;
  if ((D[0] - C[0]) * nx + (D[1] - C[1]) * ny < 0) { nx = -nx; ny = -ny; }
  const along = (t, off) => [C[0] + ex * t + nx * off, C[1] + ey * t + ny * off];
  const sliver = [along(0.14, 1.0), along(0.78, 1.0), along(0.7, 5.6), along(0.2, 4.8)];
  c.save();
  c.globalAlpha *= 0.8;
  crayonPatch(c, (q) => pathPoly(q, sliver, true), RUBBER_PINK, box, {
    hatch: RUBBER_PINK_LO, hatchAlpha: 0.5, hatchSpacing: 5.4, seed: seed + 2, grainAlpha: 0.3,
  });
  c.restore();
  if (detail >= 2) {
    // Fold line along the diagonal, just inside the inner edge.
    const f1 = along(0.03, 1.6), f2 = along(0.95, 1.6);
    detailLine(c, (q) => { q.moveTo(f1[0], f1[1]); q.lineTo(f2[0], f2[1]); }, 1.6, '#8A6A4A', 0.55);
  }
}

/* ------------------------------------------------------------------ limbs, hands, feet */
function shoulderOf(kind, body, faceY) {
  return kind === 'eraser'
    ? { x: body.half * 0.95, y: faceY + 16 }
    : { x: body.half * 0.96, y: faceY + 26 };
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
    left = { x: left.x - 4 * lift, y: left.y - 42 * lift };
    right = { x: right.x + 4 * lift, y: right.y - 42 * lift };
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

// Thick dark-brown crayon legs ending in big canvas sneakers.
function legTo(c, hipX, hipY, foot, side, detail, style = 'classic', time = 0, colour) {
  const x0 = side * hipX;
  const y0 = hipY;
  const x1 = foot.x;
  const y1 = foot.y - 17.0;
  const kx = (x0 + x1) / 2 - side * 2.4;
  const ky = (y0 + y1) / 2 + (foot.y < -1 ? -3.5 : 0.5);
  // One thick leg tube with a slight knee bend.
  limbArc(c, x0, y0, kx, ky, x1, y1, 8.6, undefined, 7 + side);
  shoe(c, foot.x, foot.y, side, colour, detail, style, time);
}

// Thick dark-brown crayon arms with a bent elbow, ending in big cream mitten paws.
function armTo(c, kind, hand, side, body, faceY, detail, style = 'white') {
  const shoulder = shoulderOf(kind, body, faceY);
  const sx = side * shoulder.x;
  const sy = shoulder.y;
  const dx = hand.x - sx;
  const dy = hand.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = side * clamp(15 - len * 0.06, 4, 15);
  const mx = (sx + hand.x) / 2 - (dy / len) * bend;
  const my = (sy + hand.y) / 2 + (dx / len) * bend;
  // One thick arm tube through the elbow control point so the bend reads clearly.
  limbArc(c, sx, sy, mx, my, hand.x, hand.y, 8.8, undefined, 5 + side);
  const angle = clamp(Math.atan2(dx, -dy) * 0.3, -0.45, 0.45);
  glove(c, hand.x, hand.y, angle, hand.shape, detail, 1.28, style);
}

/* ------------------------------------------------------------------ accessories (unchanged IDs) */
function accessories(c, kind, look, body, detail, time) {
  if (!look) return;
  if (look.decal && look.decal !== 'none') sticker(c, look.decal, 0, body.decal, detail, null);
  if (look.topper && look.topper !== 'none') topper(c, kind, look.topper, 0, body.crown, detail, time);
}


export { PENCIL_FACE, REST_HAND, CLIP_REST, eraserFaceY, eraserBandTop, bodyOf, tillyBodyPts, coneBuild, leadBuild, moBodyPts, moFlap, shoulderOf, handPoints, footPoints, legTo, armTo, accessories };
