// characters.js — Tilly the Pencil and Mo the Eraser for The Long Desk (see docs/THEME.md).
//
// The only lines on screen are the ones the players draw. Tilly and Mo are flat pieces of cut card:
// no black outlines, no gloves, no wire legs, no shoes. Each body is 1 to 4 flat shapes, each with a
// visible thickness edge (the same silhouette in a darker shade, shifted down 4% of a tile) and one
// soft contact shadow. Faces are graphite ovals with a white dot, one small mouth and, only for
// focus, worry and frustration, a pair of brows.
//
// Coordinates: feet on y = 0, up is negative y, x = 0 is the centre. 140 local units = one tile.
// The module is pure Canvas 2D: no DOM calls and no random numbers. The TV, the phones and
// scripts/preview-characters.mjs all draw the same characters.
import {
  COLORS, PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES,
  SHAPE, TOOL_ANCHORS,
} from './theme.js';

export { PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES };
export const INK = COLORS.graphite;
export const PAPER = COLORS.paper;
export const PAPER_HI = COLORS.paper;

const TAU = Math.PI * 2;
const THICK = SHAPE.thickness * CHAR_SCALE;       // 4% of a tile: the card thickness edge
const SHADOW_X = SHAPE.shadow.x * CHAR_SCALE;     // 6% of a tile
const SHADOW_Y = SHAPE.shadow.y * CHAR_SCALE;     // 9% of a tile

// Drawn ink colours. The Pencil's point and the line she draws share one colour.
const INK_COLOUR = {
  graphite: COLORS.graphite, blue: '#2F5BEA', red: '#D63B3B',
  green: '#1E8A5A', violet: '#6B3FA0', sepia: '#7A5230',
};

// Model table. Phase 1 draws Classic (hb) and Block (school) in full; the other bodies keep the
// same anchors and colours until Phase 3 gives each one its own silhouette. Keys match MODELS.
const MODEL_FX = {
  pencil: {
    hb: { body: 'classic' },
    mech: { body: 'clicker' },
    carpenter: { body: 'builder' },
    colour: { body: 'crayon' },
    charcoal: { body: 'smudge' },
    redEditor: { body: 'twotone' },
    artist: { body: 'brush' },
    gold: { body: 'golden' },
  },
  eraser: {
    school: { body: 'block' },
    vinyl: { body: 'snowslab' },
    kneaded: { body: 'dough' },
    charcoal: { body: 'night' },
    chalk: { body: 'board' },
    ink: { body: 'duo' },
  },
};

/* ------------------------------------------------------------------ anchors (spec §7.1, §12.3) */
// Every body has the six anchors a look can attach to: face, crown, decal, armL, armR, feet.
const TILLY_FACE_Y = -CHAR_TILES.pencil * CHAR_SCALE * 0.70;   // eyes at 70% of body height
const MO_FACE_Y = -CHAR_TILES.eraser * CHAR_SCALE * 0.72;      // eyes at 72% of height
const TILLY_HALF = (CHAR_WIDTH_TILES.pencil * CHAR_SCALE) / 2;  // 37.8
const MO_HALF = (CHAR_WIDTH_TILES.eraser * CHAR_SCALE) / 2;     // 50.4
const TILLY_BOTTOM = -10, TILLY_BARREL_TOP = -CHAR_TILES.pencil * CHAR_SCALE * 0.89; // -124.6
const TILLY_TIP = -CHAR_HEIGHT.pencil;                          // -168
const MO_BOTTOM = -6, MO_TOP = -CHAR_HEIGHT.eraser;             // -120.4
const TILLY_SHOULDER_Y = TILLY_FACE_Y + 54;
const MO_SHOULDER_Y = MO_FACE_Y + 18;

const BASE_ANCHORS = {
  pencil: { face: { x: 0, y: TILLY_FACE_Y }, crown: { x: 0, y: TILLY_TIP }, decal: { x: 0, y: TILLY_BARREL_TOP + 44 }, armL: { x: -TILLY_HALF, y: TILLY_SHOULDER_Y }, armR: { x: TILLY_HALF, y: TILLY_SHOULDER_Y }, feet: { x: 0, y: 0 } },
  eraser: { face: { x: 0, y: MO_FACE_Y }, crown: { x: 0, y: MO_TOP }, decal: { x: 0, y: MO_BOTTOM - 24 }, armL: { x: -MO_HALF, y: MO_SHOULDER_Y }, armR: { x: MO_HALF, y: MO_SHOULDER_Y }, feet: { x: 0, y: 0 } },
};

export const CHAR_ANCHORS = Object.freeze({
  pencil: Object.freeze(Object.fromEntries(Object.keys(MODEL_FX.pencil).map((m) => [m, Object.freeze({ ...BASE_ANCHORS.pencil })]))),
  eraser: Object.freeze(Object.fromEntries(Object.keys(MODEL_FX.eraser).map((m) => [m, Object.freeze({ ...BASE_ANCHORS.eraser })]))),
});

// The list of anchor names every body must carry (used by the tests).
export const ANCHOR_NAMES = TOOL_ANCHORS;

/* ------------------------------------------------------------------ shelf helpers */

function namedColour(colour) {
  return colour;
}

// A flat filled shape. No stroke: the cut edge is smooth and there are no black outlines.
function fillPath(c, path, colour) {
  c.beginPath();
  path(c);
  c.fillStyle = namedColour(colour);
  c.fill();
}

// The card thickness: the same silhouette in the darker shade, shifted down 4% of a tile.
function thickness(c, path, colour) {
  c.save();
  c.translate(0, THICK);
  fillPath(c, path, colour);
  c.restore();
}

// One soft contact shadow, drawn as a filled path (never a blur). Offset (6%, 9%) of a tile.
function contactShadow(c, rx) {
  c.fillStyle = COLORS.shadow;
  c.beginPath();
  c.ellipse(SHADOW_X, SHADOW_Y * 0.8, rx, rx * 0.2, 0, 0, TAU);
  c.fill();
}

/* ------------------------------------------------------------------ face (spec §6.1, §6.5) */

function faceColour() { return COLORS.graphite; }

// One eye: a solid graphite oval with one white dot. No lids, no lashes, no whites.
// `mode` is the animator's expression name; `side` is -1 for the left eye and 1 for the right.
function eye(c, x, y, rx, ry, mode, blink, look, side = -1) {
  const ex = x + (look || 0) * rx * 0.5;
  if (blink || mode === 'hurt') {
    c.strokeStyle = faceColour();
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ex - rx, y + 0.5);
    c.lineTo(ex + rx, y + 0.5);
    c.stroke();
    return;
  }
  if (mode === 'happy' || mode === 'cheer') {
    c.strokeStyle = faceColour();
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ex - rx, y + ry * 0.35);
    c.quadraticCurveTo(ex, y - ry * 0.95, ex + rx, y + ry * 0.35);
    c.stroke();
    return;
  }
  let w = 1, h = 1;
  if (mode === 'startled') { w = 1.2; h = 1.2; }
  else if (mode === 'curious' || mode === 'eager') { w = 0.95; h = 1.24; }
  else if (mode === 'focus') { w = 1.02; h = 0.7; }
  else if (mode === 'frustrated') { w = 1.02; h = 0.78; }
  else if (mode === 'confused') { h = side < 0 ? 1.22 : 0.72; }
  c.fillStyle = faceColour();
  c.beginPath();
  c.ellipse(ex, y, rx * w, ry * h, 0, 0, TAU);
  c.fill();
  // One white dot, top left.
  c.fillStyle = '#FFFFFF';
  c.beginPath();
  c.arc(ex - rx * 0.3, y - ry * h * 0.34, Math.max(1.1, rx * 0.3), 0, TAU);
  c.fill();
}

// Brows are hidden by default; they appear only for focus, worry and frustration.
function brows(c, cx, y, half, mode) {
  if (mode !== 'focus' && mode !== 'frustrated' && mode !== 'confused') return;
  c.strokeStyle = faceColour();
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  const left = { x: cx - half, tilt: 0 }, right = { x: cx + half, tilt: 0 };
  if (mode === 'focus') { left.tilt = 0.6; right.tilt = 0.6; }
  else if (mode === 'frustrated') { left.tilt = 2.2; right.tilt = 2.2; }
  else { left.tilt = 1.8; right.tilt = 0.4; }
  for (const [b, side] of [[left, -1], [right, 1]]) {
    const dy = mode === 'confused' && side > 0 ? -2.4 : 0;
    c.beginPath();
    c.moveTo(b.x - half * 0.8, y + dy + b.tilt * side * -1);
    c.lineTo(b.x + half * 0.8, y + dy - b.tilt * side * -1);
    c.stroke();
  }
}

// Two flat discs in a darker body shade, shown for happy and effort.
function cheeks(c, cx, y, size, colour, mode) {
  if (mode !== 'happy' && mode !== 'cheer' && mode !== 'focus') return;
  c.save();
  c.globalAlpha = 0.55;
  c.fillStyle = colour;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.arc(cx + side * size * 2.2, y, size, 0, TAU);
    c.fill();
  }
  c.restore();
}

// One small mouth shape, swapped per expression. Lines on a face are allowed by the line rules.
function mouth(c, x, y, s, mode) {
  c.strokeStyle = faceColour();
  c.fillStyle = faceColour();
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (mode === 'cheer') {
    // Open half-disc smile.
    c.beginPath();
    c.moveTo(x - s, y - s * 0.2);
    c.lineTo(x + s, y - s * 0.2);
    c.quadraticCurveTo(x, y + s * 1.25, x - s, y - s * 0.2);
    c.closePath();
    c.fill();
    return;
  }
  if (mode === 'happy') {
    c.beginPath();
    c.moveTo(x - s, y - s * 0.1);
    c.quadraticCurveTo(x, y + s * 1.2, x + s, y - s * 0.1);
    c.stroke();
    return;
  }
  if (mode === 'startled') {
    c.beginPath();
    c.ellipse(x, y + s * 0.1, s * 0.5, s * 0.62, 0, 0, TAU);
    c.fill();
    return;
  }
  if (mode === 'curious' || mode === 'eager') {
    c.beginPath();
    c.ellipse(x, y, s * 0.42, s * 0.5, 0, 0, TAU);
    c.stroke();
    return;
  }
  c.beginPath();
  if (mode === 'focus') {
    c.moveTo(x - s * 0.7, y);
    c.lineTo(x + s * 0.7, y);
  } else if (mode === 'frustrated') {
    c.moveTo(x - s * 0.75, y + s * 0.15);
    c.quadraticCurveTo(x, y - s * 0.35, x + s * 0.75, y + s * 0.15);
  } else if (mode === 'hurt') {
    c.moveTo(x - s * 0.7, y + s * 0.2);
    c.quadraticCurveTo(x - s * 0.25, y - s * 0.3, x, y + s * 0.1);
    c.quadraticCurveTo(x + s * 0.25, y + s * 0.45, x + s * 0.7, y + s * 0.05);
  } else if (mode === 'confused') {
    c.moveTo(x - s * 0.8, y);
    c.quadraticCurveTo(x - s * 0.35, y - s * 0.5, x, y);
    c.quadraticCurveTo(x + s * 0.35, y + s * 0.5, x + s * 0.8, y);
  } else {
    // idle: one small soft arc
    c.moveTo(x - s * 0.7, y - s * 0.05);
    c.quadraticCurveTo(x, y + s * 0.7, x + s * 0.7, y - s * 0.05);
  }
  c.stroke();
}

/* ------------------------------------------------------------------ limbs (spec §6.1) */

// Two small half-disc feet tucked directly under the body. No legs, no shoes.
function feet(c, half, y, r, colour, stepPhase, walk) {
  const step = Math.sin(stepPhase) * 3.2 * Math.min(1, Math.abs(walk) > 0 ? 1 : 0);
  const liftL = Math.max(0, step) * 0.9, liftR = Math.max(0, -step) * 0.9;
  const path = (cx, lift) => (p) => {
    p.moveTo(cx - r, y - lift);
    p.arc(cx, y - lift, r, 0, Math.PI);
    p.closePath();
  };
  fillPath(c, path(-half - step * 0.4, liftL), colour);
  fillPath(c, path(half - step * 0.4, liftR), colour);
}

// A short rounded card tab. No hands, fingers or gloves. The brass split pin is drawn separately
// (after the body) so it stays visible on both shoulders.
function arm(c, shoulderX, shoulderY, dir, colour, edge, iface, phase, lift, tool) {
  const swing = (walkSwing(phase)) * 0.22 + (iface || 0) * 0.22;
  const rot = -dir * (0.58 + swing) - dir * Math.max(0, lift) * 1.75 - dir * tool * 0.55;
  c.save();
  c.translate(shoulderX, shoulderY);
  c.rotate(rot);
  const tab = (p) => p.roundRect(-6.5, -5, 13, 32, 6.5);
  // Thickness edge and tab face.
  c.save();
  c.translate(0, 3.4);
  fillPath(c, tab, edge);
  c.restore();
  fillPath(c, tab, colour);
  c.restore();
}

// Brass split pin: a warm disc with a bright rim and a dark centre hole, over the arm joint.
function pin(c, x, y) {
  c.fillStyle = '#8A6720';
  c.beginPath();
  c.arc(x, y, 4.2, 0, TAU);
  c.fill();
  c.fillStyle = '#D9A93A';
  c.beginPath();
  c.arc(x, y, 3.5, 0, TAU);
  c.fill();
  c.fillStyle = '#FFE08A';
  c.beginPath();
  c.arc(x - 1, y - 1, 1.5, 0, TAU);
  c.fill();
  c.fillStyle = '#6B4F16';
  c.beginPath();
  c.arc(x, y, 1.0, 0, TAU);
  c.fill();
}

function walkSwing(phase) {
  return Math.sin(phase);
}

/* ------------------------------------------------------------------ Tilly (pencil, Classic) */

function drawTilly(c, look, a, opts) {
  const f = PENCIL_FINISH[look.finish] || PENCIL_FINISH.honey;
  const mode = a.expression || 'idle';
  const walk = a.walk || 0;
  const tool = a.tool || 0;
  const lean = a.lean || 0;
  const cheer = a.cheer || 0;
  const look2 = a.look || 0;
  const blink = !!a.blinking;
  const time = opts.time || 0;
  const point = INK_COLOUR[look.ink] || COLORS.graphite;
  const hw = TILLY_HALF;
  const bottom = TILLY_BOTTOM;
  const barrelTop = TILLY_BARREL_TOP;
  const tip = TILLY_TIP;
  const faceY = TILLY_FACE_Y;
  const stepPhase = a.stepPhase !== undefined ? a.stepPhase : walk;

  // Pose channels from animation-manager.js: squash, stretch, breath, tilt, lean, slide.
  const sq = a.squash || 0, st = a.stretch || 0, breath = a.breath || 0;
  const press = a.press || 0;
  const sx = 1 + st * 0.3 - sq * 0.18 + breath * 0.006 + press * 0.04;
  const sy = 1 - sq * 0.22 + st * 0.4 - breath * 0.006 - press * 0.03;
  const idleSway = Math.sin(time * (TAU / 2.4)) * 0.035;   // 2.4 s sway, ±2°

  c.save();
  if (a.opacity !== undefined && a.opacity < 1) c.globalAlpha *= Math.max(0, a.opacity);
  if (opts.shadow !== false) contactShadow(c, hw * 0.72);
  c.rotate(a.tilt || 0);
  c.translate((a.slide || 0) * 6, 0);
  c.scale(sx, sy);
  c.rotate(lean * 0.6 + idleSway);

  // Back arm (behind the barrel).
  arm(c, -hw, TILLY_SHOULDER_Y, -1, f.lo, f.lo, a.armSwing || 0, walk + Math.PI, 0.08 + cheer * 0.55, tool * 0.4);

  // Feet: two half-discs tucked under the base.
  feet(c, 17, 0, 8.5, f.lo, stepPhase, walk);

  // Barrel: three flat vertical facets with a thickness edge. No gradient, no outline.
  const barrelPath = (p) => p.roundRect(-hw, barrelTop, hw * 2, bottom - barrelTop, 5);
  thickness(c, barrelPath, f.lo);
  c.save();
  c.beginPath();
  barrelPath(c);
  c.clip();
  c.fillStyle = f.mid;
  c.fillRect(-hw, barrelTop - THICK, hw * 2, bottom - barrelTop + THICK * 2);
  // Left facet catches the light, the right facet sits in shade.
  c.fillStyle = f.hi;
  c.fillRect(-hw, barrelTop - THICK, hw * 0.62, bottom - barrelTop + THICK * 2);
  c.fillStyle = f.lo;
  c.fillRect(hw * 0.36, barrelTop - THICK, hw * 0.64, bottom - barrelTop + THICK * 2);
  // Fine grain on the card, at low opacity (never on the face).
  c.fillStyle = COLORS.grain;
  for (let i = 0; i < 9; i++) {
    const gy = barrelTop + 14 + i * 11 + (i % 3) * 2;
    c.fillRect(-hw + 6, gy, hw * 2 - 12, 1.4);
  }
  c.restore();
  // Re-apply the barrel silhouette colour over the facet boundaries: flat cut edges only.

  // Foil ferrule band at the base. No pink rubber end.
  const bandY = bottom - 14;
  const bandPath = (p) => p.roundRect(-hw - 1.5, bandY, hw * 2 + 3, 15, 3);
  thickness(c, bandPath, '#8C99AD');
  fillPath(c, bandPath, COLORS.foil);
  c.fillStyle = '#C9D4E2';
  c.fillRect(-hw + 2, bandY + 1, hw * 0.7, 13);
  c.fillStyle = '#8C99AD';
  c.fillRect(hw * 0.45, bandY, hw * 0.55, 15);

  // Cone and blunt graphite point. The point tips like a nodding head with tipBend.
  const tipBend = Math.max(-1, Math.min(1, a.tipBend || 0));
  c.save();
  c.translate(0, barrelTop);
  c.rotate(tipBend * 0.45);
  c.translate(0, -barrelTop);
  // Wide wooden cone: straight sides from the barrel shoulders to the lead collar.
  const conePath = (p) => {
    p.moveTo(-hw, barrelTop + 1);
    p.lineTo(-5.5, tip + 10);
    p.lineTo(5.5, tip + 10);
    p.lineTo(hw, barrelTop + 1);
    p.closePath();
  };
  // Thickness edge under the wood, then the wood itself, shaded on the right.
  thickness(c, conePath, '#D9AE84');
  fillPath(c, conePath, COLORS.wood);
  c.save();
  c.beginPath();
  conePath(c);
  c.clip();
  c.fillStyle = '#DBAE82';
  c.beginPath();
  c.moveTo(hw * 0.28, barrelTop + 1);
  c.lineTo(hw, barrelTop + 1);
  c.lineTo(5.5, tip + 10);
  c.lineTo(3, tip + 10);
  c.closePath();
  c.fill();
  // Signature: pale ringed wood grain on the cone.
  c.strokeStyle = 'rgba(255,246,226,.7)';
  c.lineWidth = 1.5;
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const gy = barrelTop - 8 - i * 7;
    const halfW = hw * (1 - (8 + i * 7) / (barrelTop - tip - 10));
    c.beginPath();
    c.moveTo(-halfW * 0.72, gy);
    c.quadraticCurveTo(0, gy - 4, halfW * 0.72, gy);
    c.stroke();
  }
  c.restore();
  // Blunt graphite point, in the ink colour.
  const pointPath = (p) => {
    p.moveTo(-5.5, tip + 10);
    p.lineTo(-3.2, tip + 2.6);
    p.quadraticCurveTo(0, tip, 3.2, tip + 2.6);
    p.lineTo(5.5, tip + 10);
    p.closePath();
  };
  thickness(c, pointPath, '#1A2236');
  fillPath(c, pointPath, point);
  // Small facet on the point keeps the light from the upper left.
  c.fillStyle = 'rgba(255,255,255,.16)';
  c.beginPath();
  c.moveTo(-4.6, tip + 9);
  c.lineTo(-2.6, tip + 4);
  c.lineTo(-0.4, tip + 3);
  c.lineTo(-1.6, tip + 9);
  c.closePath();
  c.fill();
  c.restore();

  // Face: eyes at 70% of body height, spaced one eye-width apart.
  brows(c, 0, faceY - 13, 8.4, mode);
  eye(c, -8.4, faceY, 4.4, 6.2, mode, blink, look2, -1);
  eye(c, 8.4, faceY, 4.4, 6.2, mode, blink, look2, 1);
  cheeks(c, 0, faceY + 9, 3.4, f.lo, mode);
  mouth(c, 0, faceY + 17, 5.6, mode);

  // Front arm, with a tiny scribble flick while drawing. Both split pins go on last.
  arm(c, hw, TILLY_SHOULDER_Y, 1, f.mid, f.lo, (a.armSwing || 0) + Math.sin(time * 22) * tool * 0.25, walk + 1.3, tool * 0.4 + cheer * 0.65 + (a.armLift || 0), tool);
  pin(c, -hw + 1, TILLY_SHOULDER_Y);
  pin(c, hw - 1, TILLY_SHOULDER_Y);
  c.restore();
}

/* ------------------------------------------------------------------ Mo (eraser, Block) */

function drawMo(c, look, a, opts) {
  const s = ERASER_SLEEVE[look.sleeve] || ERASER_SLEEVE.pearl;
  const mode = a.expression || 'idle';
  const walk = a.walk || 0;
  const tool = a.tool || 0;
  const lean = a.lean || 0;
  const cheer = a.cheer || 0;
  const look2 = a.look || 0;
  const blink = !!a.blinking;
  const time = opts.time || 0;
  const hw = MO_HALF;
  const top = MO_TOP, bottom = MO_BOTTOM;
  const faceY = MO_FACE_Y;
  const stepPhase = a.stepPhase !== undefined ? a.stepPhase : walk;
  const RUBBER = { hi: COLORS.eraserHi, mid: COLORS.eraser, lo: COLORS.eraserLo, edge: '#C94E66', crumb: '#FFC2CE' };

  // Rubber squashes more than wood or card: breath is 2% squash on a 3.2 s cycle.
  const sq = a.squash || 0, st = a.stretch || 0, breath = a.breath || 0;
  const press = a.press || 0;
  const idleBreath = Math.sin(time * (TAU / 3.2)) * 0.01;
  const sx = 1 + sq * 0.26 + st * 0.18 + press * 0.14 + breath * 0.01 - idleBreath;
  const sy = 1 - sq * 0.34 + st * 0.3 - press * 0.2 - breath * 0.01 + idleBreath;
  const sleeveH = (bottom - top) * 0.38;
  const sleeveTop = bottom - sleeveH;

  // Rounded slab with the top-right corner worn into a slant.
  const slab = (p) => {
    const r = 13;
    p.moveTo(-hw + r, top);
    p.lineTo(hw - 26, top);
    p.lineTo(hw, top + 24);
    p.lineTo(hw, bottom - r);
    p.quadraticCurveTo(hw, bottom, hw - r, bottom);
    p.lineTo(-hw + r, bottom);
    p.quadraticCurveTo(-hw, bottom, -hw, bottom - r);
    p.lineTo(-hw, top + r);
    p.quadraticCurveTo(-hw, top, -hw + r, top);
    p.closePath();
  };

  c.save();
  if (a.opacity !== undefined && a.opacity < 1) c.globalAlpha *= Math.max(0, a.opacity);
  if (opts.shadow !== false) contactShadow(c, hw * 0.7);
  c.rotate(a.tilt || 0);
  c.translate((a.slide || 0) * 6, 0);
  c.scale(sx, sy);
  c.rotate(lean * 0.5);

  // Back arm.
  arm(c, -hw, MO_SHOULDER_Y, -1, RUBBER.lo, RUBBER.edge, a.armSwing || 0, walk + Math.PI, 0.08 + cheer * 0.55, tool * 0.4);

  // Feet: two small half-discs tucked under the slab.
  feet(c, 22, 0, 8.5, RUBBER.lo, stepPhase, walk);

  // Thickness edge, rubber slab, top light band and shaded right side. No outline.
  thickness(c, slab, RUBBER.lo);
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  c.fillStyle = RUBBER.mid;
  c.fillRect(-hw, top - THICK, hw * 2, bottom - top + THICK * 2);
  // Top catches the morning light.
  c.fillStyle = RUBBER.hi;
  c.fillRect(-hw, top - THICK, hw * 2, 15);
  // Right side sits in shade.
  c.fillStyle = RUBBER.lo;
  c.fillRect(hw - 15, top - THICK, 15, bottom - top + THICK * 2);
  // Lower face of the rubber is slightly darker before the sleeve covers it.
  c.fillStyle = 'rgba(201,78,102,.28)';
  c.fillRect(-hw, sleeveTop - 10, hw * 2, 10);
  // The worn corner: the signature of Mo. Small crumb bumps along the slant stay inside the slab.
  c.fillStyle = RUBBER.crumb;
  const rubs = Math.max(0, Math.min(4, Math.floor(opts.rubs || 0)));
  for (let i = 0; i < 2 + rubs; i++) {
    const p = 0.2 + i * 0.14;
    c.beginPath();
    c.arc(hw - 26 + p * 26 - 5, top + p * 24 + 6, 2.6 + (i % 2) * 0.7, 0, TAU);
    c.fill();
  }
  c.restore();

  // Paper sleeve over the lower 38%, never crossing the face. Cobalt with one white stripe.
  const sleeve = (p) => p.roundRect(-hw, sleeveTop, hw * 2, sleeveH, [0, 0, 8, 8]);
  thickness(c, sleeve, s.lo);
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  fillPath(c, sleeve, s.mid);
  c.fillStyle = s.hi;
  c.fillRect(-hw, sleeveTop, hw * 0.5, sleeveH);
  c.fillStyle = s.lo;
  c.fillRect(hw - 15, sleeveTop, 15, sleeveH);
  // One clean white stripe around the sleeve.
  c.fillStyle = '#FFFFFF';
  c.fillRect(-hw, sleeveTop + sleeveH * 0.36, hw * 2, sleeveH * 0.16);
  c.restore();

  // Face: on the bare rubber, eyes at 72% of height.
  brows(c, 0, faceY - 14, 10, mode);
  eye(c, -10.4, faceY, 4.8, 6.6, mode, blink, look2, -1);
  eye(c, 10.4, faceY, 4.8, 6.6, mode, blink, look2, 1);
  cheeks(c, 0, faceY + 10, 3.8, RUBBER.lo, mode);
  mouth(c, 0, faceY + 19, 5.8, mode);

  // Front arm scrubs side to side while rubbing. Both split pins go on last.
  arm(c, hw, MO_SHOULDER_Y, 1, RUBBER.lo, RUBBER.edge, (a.armSwing || 0) + Math.sin(time * 16) * tool * 0.45, walk + 1.2, tool * 0.4 + cheer * 0.65 + (a.armLift || 0), tool);
  pin(c, -hw + 1, MO_SHOULDER_Y);
  pin(c, hw - 1, MO_SHOULDER_Y);
  c.restore();
}

/* ------------------------------------------------------------------ entry points */

// Drawn height in local units: Tilly 1.20 tiles, Mo 0.86 tiles (feet at y = 0).
export function drawCharacter(c, kind, look, a = {}, opts = {}) {
  const clean = look || {};
  if (kind === 'eraser') return drawMo(c, clean, a, opts);
  return drawTilly(c, clean, a, opts);
}

// A small standing portrait used by the phone customiser and the TV's cast cards. The drawing is
// scaled to fit `w` × `h` with a margin and stands on a soft contact shadow.
export function drawPortrait(ctx, kind, look, w, h, a = {}, opts = {}) {
  const full = CHAR_HEIGHT[kind] || CHAR_HEIGHT.pencil;
  const fit = Math.min((h * 0.84) / full, (w * 0.62) / (CHAR_WIDTH_TILES[kind] || 0.6) / CHAR_SCALE);
  ctx.save();
  ctx.translate(w / 2, h * 0.92);
  ctx.scale(fit, fit);
  drawCharacter(ctx, kind, look, { ...a, lean: 0 }, opts);
  ctx.restore();
}
