// characters.js — Tilly the Pencil and Mo the Eraser for The Long Desk (see docs/THEME.md §4–5).
//
// The only lines on screen are the ones the players draw. Tilly and Mo are flat pieces of cut card:
// no black outlines, no gloves, no wire legs, no shoes. Each body is built from one to four flat
// shapes, each with a visible thickness edge (the same silhouette in a darker shade, shifted down
// 4% of a tile) and one soft contact shadow. Faces are graphite ovals with a white dot, one small
// mouth, optional freckles or round spectacles, and brows only for focus, confusion and frustration.
//
// Coordinates: feet at y = 0, up is negative y, x = 0 is the centre. 140 local units = one tile.
// The module is pure Canvas 2D: no DOM calls, no timers, no random numbers. The TV, the phones and
// the preview scripts all draw the same characters from the same look and pose.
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

// The Pencil's lead and the line she draws share one colour (spec §7.2).
export const INK_COLOUR = {
  graphite: COLORS.graphite, blue: '#2F5BEA', red: '#D63B3B',
  green: '#1E8A5A', violet: '#6B3FA0', sepia: '#7A5230',
};

/* ------------------------------------------------------------------ face geometry (spec §6.2–6.3) */
const FACE_Y = {
  pencil: -CHAR_TILES.pencil * CHAR_SCALE * 0.70,   // -117.6: eyes at 70% of body height
  eraser: -CHAR_TILES.eraser * CHAR_SCALE * 0.72,   // -86.7: eyes at 72% of height
};
const BOTTOM = { pencil: -8, eraser: -6 };
const BARREL_TOP = -128;                            // the pencil's mass starts here on every body
const ERASER_TOP = -CHAR_HEIGHT.eraser;             // -120.4
const ARM_Y = { pencil: FACE_Y.pencil + 54, eraser: FACE_Y.eraser + 18 };

/* ------------------------------------------------------------------ the bodies (spec §7.3) */
// Every body carries its own silhouette, its own crown (where a topper sits) and its own barrel or
// sleeve line (where a sticker sits). `half` is the arm position; `width` is the widest point.
const PENCIL_BODIES = {
  hb: { label: 'Classic', half: 37.8, width: 37.8, crown: -168, decal: -46 },
  mech: { label: 'Clicker', half: 33, width: 35, crown: -150, decal: -44 },
  carpenter: { label: 'Builder', half: 40, width: 40, crown: -164, decal: -50 },
  colour: { label: 'Crayon', half: 36, width: 36, crown: -160, decal: -54 },
  charcoal: { label: 'Smudge', half: 39, width: 41, crown: -158, decal: -40 },
  redEditor: { label: 'Two-Tone', half: 36, width: 36, crown: -168, decal: -48 },
  artist: { label: 'Brush', half: 34, width: 34, crown: -166, decal: -44 },
  gold: { label: 'Golden', half: 37.8, width: 37.8, crown: -168, decal: -46 },
};

const ERASER_BODIES = {
  school: { label: 'Block', half: 50.4, width: 50.4, crown: -120.4, decal: -28 },
  vinyl: { label: 'Snowslab', half: 54, width: 54, crown: -118, decal: -24 },
  kneaded: { label: 'Dough', half: 55, width: 56, crown: -116, decal: -26 },
  charcoal: { label: 'Night', half: 46, width: 46, crown: -120.4, decal: -26 },
  chalk: { label: 'Board', half: 58, width: 58, crown: -118, decal: -30 },
  ink: { label: 'Duo', half: 52, width: 52, crown: -118, decal: -26 },
};

export const BODIES = Object.freeze({
  pencil: Object.freeze(PENCIL_BODIES),
  eraser: Object.freeze(ERASER_BODIES),
});

// The widest point of each role, so a portrait fits every body without clipping (spec §7.6).
const WIDEST = {
  pencil: Math.max(...Object.values(PENCIL_BODIES).map((b) => b.width)),
  eraser: Math.max(...Object.values(ERASER_BODIES).map((b) => b.width)),
};

function bodyOf(kind, look) {
  const set = kind === 'eraser' ? ERASER_BODIES : PENCIL_BODIES;
  const key = look && look.model;
  return set[key] || set[kind === 'eraser' ? 'school' : 'hb'];
}

function bodyKey(kind, look) {
  const set = kind === 'eraser' ? ERASER_BODIES : PENCIL_BODIES;
  const key = look && look.model;
  return key && set[key] ? key : (kind === 'eraser' ? 'school' : 'hb');
}

// Anchors, authored per body (spec §7.1). A topper always lands on the crown, a sticker always on
// the barrel or sleeve, and neither can be dragged onto a face by a mismatched combination.
export const CHAR_ANCHORS = Object.freeze({
  pencil: Object.freeze(Object.fromEntries(Object.keys(PENCIL_BODIES).map((m) => [m, Object.freeze({
    face: { x: 0, y: FACE_Y.pencil },
    crown: { x: 0, y: PENCIL_BODIES[m].crown },
    decal: { x: 0, y: PENCIL_BODIES[m].decal },
    armL: { x: -PENCIL_BODIES[m].half, y: ARM_Y.pencil },
    armR: { x: PENCIL_BODIES[m].half, y: ARM_Y.pencil },
    feet: { x: 0, y: 0 },
  })]))),
  eraser: Object.freeze(Object.fromEntries(Object.keys(ERASER_BODIES).map((m) => [m, Object.freeze({
    face: { x: 0, y: FACE_Y.eraser },
    crown: { x: 0, y: ERASER_BODIES[m].crown },
    decal: { x: 0, y: ERASER_BODIES[m].decal },
    armL: { x: -ERASER_BODIES[m].half, y: ARM_Y.eraser },
    armR: { x: ERASER_BODIES[m].half, y: ARM_Y.eraser },
    feet: { x: 0, y: 0 },
  })]))),
});

export const ANCHOR_NAMES = TOOL_ANCHORS;

/* ------------------------------------------------------------------ flat card helpers */
function fillPts(c, pts, colour) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

// A flat filled shape from a path builder. No stroke: cut edges are smooth.
function fillPath(c, path, colour) {
  c.beginPath();
  path(c);
  c.fillStyle = colour;
  c.fill();
}

// The card thickness: the same silhouette in the darker shade, shifted down 4% of a tile.
function thickness(c, path, colour) {
  c.save();
  c.translate(0, THICK);
  fillPath(c, path, colour);
  c.restore();
}

// One soft contact shadow, drawn as a filled path. Offset (6%, 9%) of a tile; never a blur.
function contactShadow(c, rx) {
  c.fillStyle = COLORS.shadow;
  c.beginPath();
  c.ellipse(SHADOW_X, SHADOW_Y * 0.8, rx, rx * 0.2, 0, 0, TAU);
  c.fill();
}

// How much detail the drawn height can carry (spec §6.7):
//   3 — 64 px and up: every detail;  2 — 32 to 63 px: body, facets, eyes, mouth, arms;
//   1 — under 32 px: silhouette, two colours, eyes.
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

/* ------------------------------------------------------------------ face (spec §6.1, §6.5) */
const FACE_INK = COLORS.graphite;

// One eye: a solid graphite oval with one white dot. No lids, no lashes, no whites.
function eye(c, x, y, rx, ry, mode, blink, look, side, soft) {
  const ex = x + (look || 0) * rx * 0.5;
  if (blink || mode === 'hurt') {
    c.strokeStyle = FACE_INK;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ex - rx, y + 0.5);
    c.lineTo(ex + rx, y + 0.5);
    c.stroke();
    return;
  }
  if (mode === 'happy' || mode === 'cheer') {
    c.strokeStyle = FACE_INK;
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
  if (soft) h *= 0.82;
  c.fillStyle = FACE_INK;
  c.beginPath();
  c.ellipse(ex, y, rx * w, ry * h, 0, 0, TAU);
  c.fill();
  // One white dot, upper left: the catchlight that makes a flat shape a face.
  c.fillStyle = '#FFFFFF';
  c.beginPath();
  c.arc(ex - rx * 0.3, y - ry * h * 0.34, Math.max(1.1, rx * 0.3), 0, TAU);
  c.fill();
}

// Brows are hidden by default; they appear only for focus, confusion and frustration.
function brows(c, cx, y, half, mode) {
  if (mode !== 'focus' && mode !== 'frustrated' && mode !== 'confused') return;
  c.strokeStyle = FACE_INK;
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
  c.globalAlpha = 0.5;
  c.fillStyle = colour;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.arc(cx + side * size * 2.2, y, size, 0, TAU);
    c.fill();
  }
  c.restore();
}

// One small mouth shape, swapped per expression. Lines on a face are allowed by the line rules.
function mouth(c, x, y, s, mode, gapTooth) {
  c.strokeStyle = FACE_INK;
  c.fillStyle = FACE_INK;
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const drawGap = () => {
    if (!gapTooth) return;
    c.save();
    c.fillStyle = '#FFFFFF';
    c.fillRect(x - s * 0.16, y + s * 0.08, s * 0.32, s * 0.34);
    c.restore();
  };
  if (mode === 'cheer') {
    c.beginPath();
    c.moveTo(x - s, y - s * 0.2);
    c.lineTo(x + s, y - s * 0.2);
    c.quadraticCurveTo(x, y + s * 1.25, x - s, y - s * 0.2);
    c.closePath();
    c.fill();
    drawGap();
    return;
  }
  if (mode === 'happy' || mode === 'sleepy') {
    c.beginPath();
    c.moveTo(x - s, y - s * 0.1);
    c.quadraticCurveTo(x, y + s * 1.2, x + s, y - s * 0.1);
    c.stroke();
    drawGap();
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
    c.moveTo(x - s * 0.7, y - s * 0.05);
    c.quadraticCurveTo(x, y + s * 0.7, x + s * 0.7, y - s * 0.05);
  }
  c.stroke();
  drawGap();
}

// Freckles and round spectacles are faces, so they are the only decorations allowed lines.
function faceExtras(c, face, mode, detail) {
  if (detail < 2) return;
  if (face === 'freckles') {
    c.fillStyle = 'rgba(37,48,74,.55)';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(face.x + side * (14 + i * 4.6), face.y + 7 + (i % 2) * 3.6, 1.5, 0, TAU);
        c.fill();
      }
    }
  }
  if (face === 'glasses') {
    c.strokeStyle = FACE_INK;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(face.x + side * 8.4, face.y, 9.4, 0, TAU);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(face.x - 1.5, face.y);
    c.lineTo(face.x + 1.5, face.y);
    c.moveTo(face.x - 17.6, face.y - 2);
    c.lineTo(face.x - 22, face.y - 4);
    c.moveTo(face.x + 17.6, face.y - 2);
    c.lineTo(face.x + 22, face.y - 4);
    c.stroke();
  }
}

/* ------------------------------------------------------------------ limbs (spec §6.1) */
// Two small half-disc feet tucked directly under the body. No legs, no shoes.
function feet(c, half, y, r, colour, edge, stepPhase, walk, detail) {
  const moving = Math.abs(walk) > 0 ? 1 : 0;
  const step = Math.sin(stepPhase || 0) * 3.4 * moving;
  const path = (cx, lift) => (p) => {
    p.moveTo(cx - r, y - lift);
    p.arc(cx, y - lift, r, 0, Math.PI);
    p.closePath();
  };
  if (detail >= 2) {
    thickness(c, path(-half + step, Math.max(0, step) * 0.5), edge);
    thickness(c, path(half - step, Math.max(0, -step) * 0.5), edge);
  }
  fillPath(c, path(-half + step, Math.max(0, step) * 0.5), colour);
  fillPath(c, path(half - step, Math.max(0, -step) * 0.5), colour);
}

// One short rounded card tab joined by a brass split pin. No hands, fingers or gloves.
function arm(c, sx, sy, dir, colour, edge, swing, phase, lift, tool, detail) {
  const wobble = Math.sin((phase || 0)) * 0.18;
  const angle = dir * (0.42 + (swing || 0) * 0.5 + wobble) - (lift || 0) * 0.95 * dir;
  c.save();
  c.translate(sx, sy);
  c.rotate(angle);
  const path = (p) => p.roundRect(-6.4, -3, 12.8, 30 + (tool || 0) * 4, 6.4);
  thickness(c, path, edge);
  fillPath(c, path, colour);
  if (detail >= 2) {
    // The cut-card bevel: a lighter strip down the light side.
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.fillRect(-5.2, -1.6, 3, 27);
  }
  c.restore();
}

// A brass split pin: two flat discs and a slot. Metal, so it is allowed its own marks.
function pin(c, x, y, detail) {
  if (detail < 2) return;
  c.fillStyle = '#8E6A2C';
  c.beginPath();
  c.arc(x, y, 4.2, 0, TAU);
  c.fill();
  c.fillStyle = '#D8AC57';
  c.beginPath();
  c.arc(x - 0.6, y - 0.8, 3.2, 0, TAU);
  c.fill();
  c.fillStyle = '#F4D998';
  c.beginPath();
  c.arc(x - 1.4, y - 1.6, 1.2, 0, TAU);
  c.fill();
}

/* ------------------------------------------------------------------ stickers (spec §7.2) */
function sticker(c, id, x, y, detail, tint) {
  if (!id || id === 'none' || detail < 3) return;
  const edge = tint || '#2F5BEA';
  c.save();
  c.translate(x, y);
  c.scale(0.85, 0.85);
  const flat = (pts, colour) => fillPts(c, pts, colour);
  const under = (pts) => {
    c.save();
    c.translate(0, 2.2);
    flat(pts, edge);
    c.restore();
  };
  if (id === 'star') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 10;
      const r = i % 2 ? 4.6 : 10.4;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    under(pts);
    flat(pts, COLORS.lamp);
  } else if (id === 'leaf') {
    const pts = [[-9, 2], [-3, -8], [6, -7], [10, 1], [2, 8], [-6, 7]];
    under(pts);
    flat(pts, '#3C9A5F');
    c.strokeStyle = 'rgba(255,255,255,.65)';
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-6, 6);
    c.lineTo(7, -5);
    c.stroke();
  } else if (id === 'comet') {
    under([[-2, -2], [12, -9], [7, 6]]);
    flat([[-2, -2], [12, -9], [7, 6]], '#FFC62E');
    c.fillStyle = '#2F5BEA';
    c.beginPath();
    c.arc(-3, 2, 6.4, 0, TAU);
    c.fill();
  } else if (id === 'cloud') {
    under([[-11, 4], [-8, -4], [-1, -6], [4, -3], [10, -1], [11, 5], [-11, 5]]);
    flat([[-11, 4], [-8, -4], [-1, -6], [4, -3], [10, -1], [11, 5], [-11, 5]], '#CFE0F7');
  } else if (id === 'fish') {
    under([[-11, 0], [-3, -6], [7, -6], [12, 0], [7, 6], [-3, 6]]);
    flat([[-11, 0], [-3, -6], [7, -6], [12, 0], [7, 6], [-3, 6]], '#19A7A0');
    flat([[-11, 0], [-17, -6], [-17, 6]], '#107F7A');
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.arc(4, -1, 1.6, 0, TAU);
    c.fill();
  }
  c.restore();
}

/* ------------------------------------------------------------------ toppers (spec §7.2) */
// Every topper is anchored to the crown of the body. It may rise to 1.35 tiles at most.
function topper(c, role, id, x, y, detail) {
  if (!id || id === 'none' || detail < 2) return;
  c.save();
  c.translate(x, y + 4);
  const flat = (pts, colour) => fillPts(c, pts, colour);
  const under = (pts, colour) => {
    c.save();
    c.translate(0, 3);
    flat(pts, colour);
    c.restore();
  };
  if (id === 'boat') {
    // A paper boat hat: one hull, one sail, both folded card.
    under([[-19, 0], [19, 0], [11, 10], [-11, 10]], '#B9C8E4');
    flat([[-19, 0], [19, 0], [11, 10], [-11, 10]], '#FFFFFF');
    under([[0, -20], [14, -2], [-6, -2]], '#B9C8E4');
    flat([[0, -20], [14, -2], [-6, -2]], '#EAF2FF');
    c.fillStyle = '#2F5BEA';
    c.fillRect(-17, 1.4, 34, 2.6);
    c.fillStyle = 'rgba(47,91,234,.5)';
    flat([[-6, -2], [14, -2], [11, 10]], 'rgba(47,91,234,.32)');
  } else if (id === 'tipcap') {
    // A clip-on tip cap over the point, with a little brass collar.
    under([[-9, -2], [9, -2], [7, 12], [-7, 12]], '#1F3FB0');
    flat([[-9, -2], [9, -2], [7, 12], [-7, 12]], COLORS.action);
    flat([[-6, 8], [6, 8], [5.4, 12], [-5.4, 12]], '#D8AC57');
    c.fillStyle = '#FFFFFF';
    c.fillRect(-7, 2, 14, 2);
  } else if (id === 'bow') {
    // A washi bow: two loops and a knot.
    under([[-16, -2], [-4, -9], [-3, 3], [-14, 6]], '#C94E66');
    flat([[-16, -2], [-4, -9], [-3, 3], [-14, 6]], COLORS.eraser);
    flat([[16, -2], [4, -11], [3, 2], [14, 6]], COLORS.eraserHi);
    under([[-7, 7], [7, 7], [6, 13], [-6, 13]], '#C94E66');
    flat([[-7, 7], [7, 7], [6, 13], [-6, 13]], '#E8677F');
  } else if (id === 'crest') {
    // A binder-clip crest: two black tabs and the silver wire handle.
    under([[-9, -2], [9, -2], [9, 14], [-9, 14]], '#1D2338');
    flat([[-9, -2], [9, -2], [9, 14], [-9, 14]], COLORS.graphite);
    c.strokeStyle = '#C9D4E2';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(0, -1, 7.4, Math.PI, TAU);
    c.stroke();
  } else if (id === 'thimble') {
    // A silvery thimble with punched dimples.
    under([[-11, 10], [-8, -6], [0, -14], [8, -6], [11, 10]], '#8C99AD');
    flat([[-11, 10], [-8, -6], [0, -14], [8, -6], [11, 10]], '#C9D4E2');
    c.fillStyle = 'rgba(140,153,173,.85)';
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 3 - r; i++) {
        c.beginPath();
        c.arc(-4 + i * 4 + r * 2, -1 + r * 4.4, 1.15, 0, TAU);
        c.fill();
      }
    }
  } else if (id === 'button') {
    // A button pin: one disc with two holes and a stitched thread.
    under([[-10, 4], [-6, -6], [6, -6], [10, 4]], '#1F3FB0');
    flat([[-10, 4], [-6, -6], [6, -6], [10, 4]], COLORS.action);
    c.fillStyle = '#FFFFFF';
    for (const dx of [-2.6, 2.6]) {
      c.beginPath();
      c.arc(dx, -0.6, 1.5, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#FFDA6B';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-2.6, -0.6);
    c.lineTo(2.6, -0.6);
    c.stroke();
  } else if (id === 'tab') {
    // A leaf-shaped page tab tucked behind the crown.
    under([[2, 8], [13, -2], [15, -13], [7, -10], [2, 8]], '#267345');
    flat([[2, 8], [13, -2], [15, -13], [7, -10], [2, 8]], '#3C9A5F');
  }
  c.restore();
}

/* ------------------------------------------------------------------ pencil bodies */
function pencilColours(look, model) {
  const f = PENCIL_FINISH[look.finish] || PENCIL_FINISH.honey;
  if (model === 'gold') {
    return { hi: '#FFE98A', mid: '#F2B705', lo: '#C68F00', edge: '#A97700', ink: INK_COLOUR[look.ink] || COLORS.graphite };
  }
  if (model === 'carpenter') {
    return { hi: '#F7DDBB', mid: '#EFC9A0', lo: '#C99A6C', edge: '#A9734B', ink: INK_COLOUR[look.ink] || COLORS.graphite };
  }
  if (model === 'charcoal') {
    return { hi: '#6B7186', mid: '#3B3F55', lo: '#262A3B', edge: '#181B28', ink: INK_COLOUR[look.ink] || COLORS.graphite };
  }
  return { hi: f.hi, mid: f.mid, lo: f.lo, edge: f.lo, ink: INK_COLOUR[look.ink] || COLORS.graphite };
}

function paintPencilBarrel(c, model, col, half, detail) {
  const top = BARREL_TOP, bottom = BOTTOM.pencil;
  let shape;
  if (model === 'carpenter') {
    shape = (p) => { p.moveTo(-half, top + 6); p.lineTo(half, top + 6); p.lineTo(half, bottom); p.lineTo(-half, bottom); p.closePath(); };
  } else if (model === 'charcoal') {
    shape = (p) => {
      p.moveTo(-half + 2, top + 3);
      p.lineTo(half - 3, top);
      p.lineTo(half, top + 26);
      p.lineTo(half - 2, bottom - 2);
      p.lineTo(-half + 3, bottom);
      p.lineTo(-half, top + 34);
      p.closePath();
    };
  } else if (model === 'artist') {
    shape = (p) => {
      p.moveTo(-half, top + 6);
      p.quadraticCurveTo(-half + 12, (top + bottom) / 2, -half + 4, bottom);
      p.lineTo(half - 4, bottom);
      p.quadraticCurveTo(half - 12, (top + bottom) / 2, half, top + 6);
      p.closePath();
    };
  } else if (model === 'mech') {
    shape = (p) => p.roundRect(-half, top + 8, half * 2, bottom - top - 8, 7);
  } else if (model === 'colour') {
    shape = (p) => p.roundRect(-half, top + 4, half * 2, bottom - top - 4, 8);
  } else {
    shape = (p) => {
      // The Long Desk signature pencil: a gently tapered six-sided lacquer barrel.
      p.moveTo(-half * 0.78, top);
      p.lineTo(half * 0.78, top);
      p.quadraticCurveTo(half, top + 5, half, top + 16);
      p.lineTo(half, bottom - 13);
      p.quadraticCurveTo(half, bottom, half * 0.72, bottom);
      p.lineTo(-half * 0.72, bottom);
      p.quadraticCurveTo(-half, bottom, -half, bottom - 13);
      p.lineTo(-half, top + 16);
      p.quadraticCurveTo(-half, top + 5, -half * 0.78, top);
      p.closePath();
    };
  }

  thickness(c, shape, col.edge);
  c.save();
  c.beginPath();
  shape(c);
  c.clip();
  c.fillStyle = col.mid;
  c.fillRect(-half - 4, top - 8, half * 2 + 8, bottom - top + 20);
  // Three flat vertical facets: light on the left, shade on the right (light from the upper left).
  c.fillStyle = col.hi;
  c.fillRect(-half, top - 8, half * (model === 'charcoal' ? 0.42 : 0.6), bottom - top + 20);
  c.fillStyle = col.lo;
  c.fillRect(half * 0.4, top - 8, half * 0.6, bottom - top + 20);

  if (detail >= 3) {
    if (model === 'hb' || model === 'gold' || model === 'redEditor') {
      // Fine grain on the card: two or three soft fibres, never on the face.
      c.fillStyle = COLORS.grain;
      for (let i = 0; i < 4; i++) c.fillRect(-half + 5, top + 22 + i * 15, half * 2 - 10, 1.3);
    }
    if (model === 'colour') {
      // A paper-wrapped crayon: two seams and a printed label, no gloss.
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(-half + 4, top + 52, half * 2 - 8, 2);
      c.fillRect(-half + 4, bottom - 30, half * 2 - 8, 2);
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.fillRect(-half + 10, top + 62, half * 2 - 20, 12);
    }
    if (model === 'mech') {
      // Grip bands and a side clip: a clicker pencil.
      c.fillStyle = 'rgba(20,30,60,.25)';
      for (let i = 0; i < 3; i++) c.fillRect(-half + 3, bottom - 34 + i * 8, half * 2 - 6, 3);
      c.fillStyle = '#C9D4E2';
      c.fillRect(half - 7, top + 22, 6, 58);
      c.fillStyle = '#8C99AD';
      c.fillRect(half - 7, top + 22, 6, 4);
    }
    if (model === 'charcoal') {
      // A paper grip around the middle of the stick.
      c.fillStyle = '#E8DCC8';
      c.fillRect(-half - 2, top + 62, half * 2 + 4, 26);
      c.fillStyle = 'rgba(37,48,74,.18)';
      c.fillRect(-half - 2, top + 62, half * 2 + 4, 3);
    }
    if (model === 'redEditor') {
      // Two halves: red on the left, blue on the right, split down the barrel.
      c.fillStyle = '#D63B3B';
      c.fillRect(-half, top - 8, half, bottom - top + 20);
      c.fillStyle = '#2E3F7A';
      c.fillRect(0, top - 8, half, bottom - top + 20);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.fillRect(-1, top - 8, 2, bottom - top + 20);
    }
    if (model === 'artist') {
      c.fillStyle = 'rgba(255,255,255,.18)';
      c.fillRect(-half * 0.3, top, half * 0.24, bottom - top);
    }
    if (model === 'gold') {
      // Foil facets: a second, brighter strip on the light side.
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(-half + 2, top - 8, half * 0.3, bottom - top + 20);
    }
  }
  c.restore();

  // Foil ferrule at the base. No pink rubber end: the Pencil does not carry its own eraser.
  const bandY = bottom - 15;
  const band = (p) => p.roundRect(-half - 1.5, bandY, half * 2 + 3, 16, 3);
  thickness(c, band, '#8C99AD');
  fillPath(c, band, COLORS.foil);
  c.fillStyle = '#C9D4E2';
  c.fillRect(-half + 2, bandY + 1, half * 0.8, 14);
  c.fillStyle = '#8C99AD';
  c.fillRect(half * 0.45, bandY, half * 0.55, 16);
  if (model === 'mech' && detail >= 2) {
    // The clicker sits on top of the barrel.
    const button = (p) => p.roundRect(-9, top - 18, 18, 24, 5);
    thickness(c, button, '#8C99AD');
    fillPath(c, button, '#C9D4E2');
    c.fillStyle = '#8C99AD';
    c.fillRect(-9, top - 8, 18, 4);
  }
}

// The point end of a pencil, in the model's own shape.
function paintPencilTip(c, model, col, half, detail) {
  const top = BARREL_TOP;
  const graphite = col.ink;
  if (model === 'mech') {
    // Metal clutch and a short lead: no wood.
    const taper = (p) => { p.moveTo(-half + 6, top + 10); p.lineTo(-3.4, top - 22); p.lineTo(3.4, top - 22); p.lineTo(half - 6, top + 10); p.closePath(); };
    thickness(c, taper, '#8C99AD');
    fillPath(c, taper, '#C9D4E2');
    fillPts(c, [[-2.6, -145], [2.6, -145], [1.6, -150], [-1.6, -150]], graphite);
    return;
  }
  if (model === 'carpenter') {
    // A wide flat blade ground to a chisel: one straight cut, not a cone.
    const chisel = (p) => { p.moveTo(-half, top + 8); p.lineTo(half, top + 8); p.lineTo(half - 8, top - 18); p.lineTo(-half + 14, top - 28); p.closePath(); };
    thickness(c, chisel, '#C99A6C');
    fillPath(c, chisel, COLORS.wood);
    fillPts(c, [[-half + 14, top - 28], [half - 8, top - 18], [half - 14, top - 12], [-half + 12, top - 22]], graphite);
    c.fillStyle = 'rgba(255,246,226,.55)';
    c.fillRect(-half + 16, top - 24, half * 1.2, 3);
    return;
  }
  if (model === 'colour') {
    // A wax crayon end: rounded, glossy only in so far as flat card can be.
    const dome = (p) => { p.moveTo(-half, top + 8); p.quadraticCurveTo(0, top - 34, half, top + 8); p.closePath(); };
    thickness(c, dome, col.lo);
    fillPath(c, dome, col.mid);
    c.fillStyle = col.hi;
    c.beginPath();
    c.ellipse(-half * 0.35, top - 6, half * 0.34, half * 0.5, -0.2, 0, TAU);
    c.fill();
    return;
  }
  if (model === 'charcoal') {
    // A blunt, irregular stick end.
    const blunt = (p) => { p.moveTo(-half + 3, top + 8); p.lineTo(-half + 8, top - 22); p.lineTo(half - 10, top - 26); p.lineTo(half - 1, top + 8); p.closePath(); };
    thickness(c, blunt, '#181B28');
    fillPath(c, blunt, '#333749');
    c.fillStyle = '#6B7186';
    c.beginPath();
    c.ellipse(-4, top - 16, 12, 6, -0.2, 0, TAU);
    c.fill();
    return;
  }
  if (model === 'artist') {
    // A ferrule and a soft tuft: the brush's bristles end in the ink colour.
    const ferrule = (p) => p.roundRect(-half + 2, top + 6, half * 2 - 4, 15, 3);
    thickness(c, ferrule, '#8C99AD');
    fillPath(c, ferrule, '#C9D4E2');
    const tuft = (p) => {
      p.moveTo(-half + 7, top + 8);
      p.quadraticCurveTo(-10, top - 18, -2, top - 38);
      p.quadraticCurveTo(6, top - 22, half - 7, top + 8);
      p.closePath();
    };
    thickness(c, tuft, 'rgba(20,26,40,.5)');
    fillPath(c, tuft, graphite);
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.fillRect(-half + 9, top + 4, 5, 20);
    return;
  }

  // Hexagonal pencils: a wide wooden cone and a blunt graphite point.
  const cone = (p) => {
    p.moveTo(-half, top + 1);
    p.lineTo(-5.5, top - 30);
    p.lineTo(5.5, top - 30);
    p.lineTo(half, top + 1);
    p.closePath();
  };
  thickness(c, cone, '#D9AE84');
  fillPath(c, cone, COLORS.wood);
  c.save();
  c.beginPath();
  cone(c);
  c.clip();
  c.fillStyle = '#DBAE82';
  fillPts(c, [[half * 0.28, top + 1], [half, top + 1], [5.5, top - 30], [3, top - 30]], '#DBAE82');
  if (detail >= 3) {
    // Signature: pale ringed wood grain on the cone.
    c.strokeStyle = 'rgba(255,246,226,.7)';
    c.lineWidth = 1.5;
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const gy = top - 4 - i * 7;
      const w2 = half * (1 - (4 + i * 7) / 40) * 0.72;
      c.beginPath();
      c.moveTo(-w2, gy);
      c.quadraticCurveTo(0, gy - 4, w2, gy);
      c.stroke();
    }
  }
  c.restore();
  const point = (p) => {
    p.moveTo(-5.5, top - 30);
    p.lineTo(-3.2, top - 38);
    p.quadraticCurveTo(0, top - 40, 3.2, top - 38);
    p.lineTo(5.5, top - 30);
    p.closePath();
  };
  thickness(c, point, 'rgba(20,26,40,.55)');
  fillPath(c, point, graphite);
  c.fillStyle = 'rgba(255,255,255,.16)';
  fillPts(c, [[-4.6, top - 31], [-2.6, top - 36], [-0.4, top - 37], [-1.6, top - 31]], 'rgba(255,255,255,.16)');
}

/* ------------------------------------------------------------------ eraser bodies */
function eraserColours(look, model) {
  const s = ERASER_SLEEVE[look.sleeve] || ERASER_SLEEVE.pearl;
  const rubber = model === 'charcoal'
    ? { hi: '#6B7186', mid: '#3B3F55', lo: '#262A3B', edge: '#181B28', crumb: '#7C8296' }
    : model === 'ink'
      ? { hi: '#7FA8FF', mid: '#2F6FD6', lo: '#1E4FA6', edge: '#143A7A', crumb: '#9DBDFF' }
      : { hi: COLORS.eraserHi, mid: COLORS.eraser, lo: COLORS.eraserLo, edge: '#C94E66', crumb: '#FFC2CE' };
  return { s, rubber };
}

function eraserSlab(c, model, half) {
  const top = model === 'vinyl' ? -118 : model === 'kneaded' ? -116 : ERASER_TOP;
  const bottom = BOTTOM.eraser;
  if (model === 'vinyl') {
    return {
      top, bottom,
      path: (p) => {
        p.moveTo(-half, top + 10);
        p.lineTo(half - 12, top);
        p.lineTo(half, top + 20);
        p.lineTo(half, bottom);
        p.lineTo(-half, bottom);
        p.closePath();
      },
    };
  }
  if (model === 'kneaded') {
    return {
      top, bottom,
      path: (p) => {
        p.moveTo(-half + 6, top + 8);
        p.quadraticCurveTo(-half - 4, top + 40, -half + 2, bottom - 6);
        p.quadraticCurveTo(-half + 18, bottom + 4, 0, bottom);
        p.quadraticCurveTo(half - 4, bottom + 6, half - 6, bottom - 22);
        p.quadraticCurveTo(half + 6, top + 42, half - 14, top + 6);
        p.quadraticCurveTo(0, top - 8, -half + 6, top + 8);
        p.closePath();
      },
    };
  }
  if (model === 'charcoal') {
    return {
      top, bottom,
      path: (p) => p.roundRect(-half, top, half * 2, bottom - top, [22, 22, 10, 10]),
    };
  }
  if (model === 'chalk') {
    return {
      top, bottom,
      path: (p) => {
        p.moveTo(-half, top + 14);
        p.quadraticCurveTo(-half + 10, top - 4, 0, top);
        p.quadraticCurveTo(half - 8, top + 2, half, top + 18);
        p.lineTo(half - 4, bottom);
        p.lineTo(-half + 4, bottom);
        p.closePath();
      },
    };
  }
  if (model === 'ink') {
    return {
      top, bottom,
      path: (p) => {
        p.moveTo(-half, top);
        p.lineTo(half, top);
        p.lineTo(half - 6, bottom);
        p.lineTo(-half + 18, bottom);
        p.closePath();
      },
    };
  }
  // Mo's signature soft, slightly lopsided rubber block with a worn shoulder.
  return {
    top, bottom,
    path: (p) => {
      const r = 13;
      p.moveTo(-half + r, top + 5);
      p.quadraticCurveTo(-half * 0.42, top - 4, half - 30, top + 1);
      p.quadraticCurveTo(half - 7, top + 4, half, top + 25);
      p.lineTo(half - 2, bottom - 20);
      p.quadraticCurveTo(half - 5, bottom + 3, half - 25, bottom);
      p.lineTo(-half + 18, bottom - 2);
      p.quadraticCurveTo(-half - 3, bottom - 4, -half, bottom - 22);
      p.lineTo(-half + 2, top + 22);
      p.quadraticCurveTo(-half + 3, top + 8, -half + r, top + 5);
      p.closePath();
    },
  };
}

function paintEraserBody(c, model, look, half, detail, rubs) {
  const { s, rubber } = eraserColours(look, model);
  const slab = eraserSlab(c, model, half);
  const top = slab.top, bottom = slab.bottom;
  const sleeveH = (bottom - top) * 0.38;
  const sleeveTop = bottom - sleeveH;

  thickness(c, slab.path, rubber.edge);
  c.save();
  c.beginPath();
  slab.path(c);
  c.clip();
  c.fillStyle = rubber.mid;
  c.fillRect(-half - 4, top - 8, half * 2 + 8, bottom - top + 20);
  // Top catches the morning light, the right side sits in shade.
  c.fillStyle = rubber.hi;
  c.fillRect(-half - 4, top - 8, half * 2 + 8, 15);
  c.fillStyle = rubber.lo;
  c.fillRect(half - 15, top - 8, 15, bottom - top + 20);
  if (model === 'ink') {
    // A two-colour wedge: the left half is the sleeve colour.
    c.fillStyle = s.mid;
    fillPts(c, [[-half - 4, top - 8], [-2, top - 8], [-half + 10, bottom + 8], [-half - 4, bottom + 8]], s.mid);
    c.fillStyle = 'rgba(255,255,255,.55)';
    fillPts(c, [[-2, top - 8], [2, top - 8], [-half + 16, bottom + 8], [-half + 10, bottom + 8]], 'rgba(255,255,255,.55)');
  }
  if (model === 'chalk') {
    // Wooden back with a felt base: the felt is the part that erases.
    c.fillStyle = '#7DB36A';
    c.fillRect(-half, bottom - 16, half * 2, 16);
    c.fillStyle = '#5C8A4C';
    c.fillRect(-half, bottom - 4, half * 2, 4);
    c.fillStyle = 'rgba(255,255,255,.3)';
    c.fillRect(-half + 4, bottom - 16, half * 2 - 8, 3);
  }
  if (model === 'school') {
    // The worn corner: crumb bumps along the slant grow after each rub (cosmetic, per level).
    c.fillStyle = rubber.crumb;
    const bumps = 2 + Math.max(0, Math.min(4, Math.floor(rubs || 0)));
    for (let i = 0; i < bumps; i++) {
      const p = 0.2 + i * 0.14;
      c.beginPath();
      c.arc(half - 26 + p * 26 - 5, top + p * 24 + 6, 2.6 + (i % 2) * 0.7, 0, TAU);
      c.fill();
    }
  }
  if (detail >= 3) {
    c.fillStyle = COLORS.grain;
    for (let i = 0; i < 3; i++) c.fillRect(-half + 8, top + 34 + i * 16, half * 2 - 16, 1.2);
  }
  c.restore();

  // Paper sleeve over the lower 38%, never crossing the face.
  if (model !== 'chalk') {
    const sleeve = (p) => p.roundRect(-half, sleeveTop, half * 2, sleeveH + 6, [0, 0, 8, 8]);
    thickness(c, sleeve, s.lo);
    c.save();
    c.beginPath();
    slab.path(c);
    c.clip();
    fillPath(c, sleeve, s.mid);
    c.fillStyle = s.hi;
    c.fillRect(-half, sleeveTop, half * 0.5, sleeveH);
    c.fillStyle = s.lo;
    c.fillRect(half - 15, sleeveTop, 15, sleeveH);
    c.fillStyle = '#FFFFFF';
    c.fillRect(-half, sleeveTop + sleeveH * 0.36, half * 2, sleeveH * 0.16);
    c.restore();
  }
  return { sleeveTop, top, bottom };
}

/* ------------------------------------------------------------------ material signatures */
// Small authored details that make the protagonists read as lacquered wood and soft rubber.
// They are deliberately geometric and deterministic so they remain crisp at phone scale.
function pencilMaterialDetails(c, half, detail, time, reduce) {
  if (detail < 2) return;
  c.save();
  // A narrow lacquer catchlight follows the barrel rather than painting a generic gradient.
  c.globalAlpha = 0.34;
  c.fillStyle = '#FFF4C7';
  c.beginPath();
  c.moveTo(-half * 0.56, -119);
  c.lineTo(-half * 0.34, -122);
  c.lineTo(-half * 0.34, -31);
  c.lineTo(-half * 0.56, -28);
  c.closePath();
  c.fill();
  // Two quiet wood-grain cuts on the exposed sharpened section.
  c.globalAlpha = 0.42;
  c.strokeStyle = '#A96F45';
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-half * 0.22, -131);
  c.quadraticCurveTo(-half * 0.12, -143, -half * 0.2, -153);
  c.moveTo(half * 0.12, -132);
  c.quadraticCurveTo(half * 0.2, -141, half * 0.14, -149);
  c.stroke();
  // The graphite point gives a tiny authored twitch while drawing.
  if (!reduce && time) {
    c.globalAlpha = 0.22;
    c.fillStyle = '#24283D';
    c.beginPath();
    c.ellipse(0, -160, 2.2, 4.2, Math.sin(time * 7) * 0.08, 0, TAU);
    c.fill();
  }
  c.restore();
}

function rubberMaterialDetails(c, half, detail, rubs) {
  if (detail < 2) return;
  c.save();
  // Soft bevel highlight: a short inset shape, not a hard outline.
  c.globalAlpha = 0.28;
  c.fillStyle = '#FFF0F1';
  c.beginPath();
  c.roundRect(-half * 0.72, -112, half * 0.48, 7, 3.5);
  c.fill();
  // Worn corner and tiny compression crease appear only on the high-detail pass.
  if (detail >= 3) {
    c.globalAlpha = 0.22 + Math.min(0.18, (rubs || 0) * 0.01);
    c.fillStyle = '#A94766';
    c.beginPath();
    c.ellipse(half * 0.72, -101, 5.2, 2.4, -0.5, 0, TAU);
    c.fill();
    c.strokeStyle = '#C85D7B';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-half * 0.7, -18);
    c.quadraticCurveTo(0, -14, half * 0.7, -18);
    c.stroke();
  }
  c.restore();
}

/* ------------------------------------------------------------------ Tilly */
function drawTilly(c, look, a, opts) {
  const model = bodyKey('pencil', look);
  const body = bodyOf('pencil', look);
  const col = pencilColours(look, model);
  const detail = opts.detail || detailFor(c, 'pencil');
  const mode = a.expression || 'idle';
  const walk = a.walk || 0;
  const tool = a.tool || 0;
  const lean = a.lean || 0;
  const cheer = a.cheer || 0;
  const lookX = a.look || 0;
  const blink = !!a.blinking;
  const time = opts.time || 0;
  const reduce = !!opts.reduceMotion;
  const faceY = FACE_Y.pencil;
  const half = body.half;
  const stepPhase = a.stepPhase !== undefined ? a.stepPhase : walk;
  const fold = Math.max(0, Math.min(1, a.fold || 0));

  const sq = a.squash || 0, st = a.stretch || 0, press = a.press || 0, breath = a.breath || 0;
  const idleSway = reduce ? 0 : Math.sin(time * (TAU / 2.4)) * 0.035;   // 2.4 s sway, ±2°
  const sx = 1 + sq * 0.16 + press * 0.12 - st * 0.06;
  const sy = 1 - sq * 0.22 + st * 0.4 - press * 0.06 - breath * 0.004 - fold * 0.82;

  c.save();
  if (a.opacity !== undefined && a.opacity < 1) c.globalAlpha *= Math.max(0, a.opacity);
  if (opts.shadow !== false) contactShadow(c, half * 0.72);
  c.rotate(a.tilt || 0);
  c.translate((a.slide || 0) * 6, 0);
  c.rotate(fold * 1.35);
  c.scale(sx, sy);
  c.rotate(lean * 0.6 + idleSway);

  // Back arm (behind the barrel).
  arm(c, -half, ARM_Y.pencil, -1, col.lo, col.edge, a.armSwing || 0, walk + Math.PI, 0.08 + cheer * 0.55, tool * 0.4, detail);

  // Feet: two half-discs tucked under the base.
  feet(c, 17, 0, 8.5, col.lo, col.edge, stepPhase, walk, detail);

  paintPencilBarrel(c, model, col, half, detail);
  paintPencilTip(c, model, col, half, detail);
  pencilMaterialDetails(c, half, detail, time, reduce);

  // Sticker and topper sit on their authored anchors, before the face.
  sticker(c, look.sticker, 0, body.decal, detail, col.edge);
  topper(c, 'pencil', look.topper, 0, body.crown, detail);

  // Face: eyes at 70% of the body height, spaced one eye-width apart.
  const soft = look.face === 'sleepy';
  brows(c, 0, faceY - 13, 8.4, mode);
  eye(c, -8.4, faceY, 4.4, 6.2, mode, blink, lookX, -1, soft);
  eye(c, 8.4, faceY, 4.4, 6.2, mode, blink, lookX, 1, soft);
  cheeks(c, 0, faceY + 9, 3.4, col.lo, mode);
  mouth(c, 0, faceY + 17, 5.6, soft && mode === 'idle' ? 'sleepy' : mode, look.face === 'gap' && detail >= 3);
  faceExtras(c, { x: 0, y: faceY }, look.face, detail);

  // Front arm, with a tiny scribble flick while drawing. Both split pins go on last.
  arm(c, half, ARM_Y.pencil, 1, col.mid, col.edge, (a.armSwing || 0) + Math.sin(time * 22) * tool * 0.25 * (reduce ? 0 : 1), walk + 1.3, tool * 0.4 + cheer * 0.65 + (a.armLift || 0), tool, detail);
  pin(c, -half + 1, ARM_Y.pencil, detail);
  pin(c, half - 1, ARM_Y.pencil, detail);
  c.restore();
}

/* ------------------------------------------------------------------ Mo */
function drawMo(c, look, a, opts) {
  const model = bodyKey('eraser', look);
  const body = bodyOf('eraser', look);
  const detail = opts.detail || detailFor(c, 'eraser');
  const mode = a.expression || 'idle';
  const walk = a.walk || 0;
  const tool = a.tool || 0;
  const lean = a.lean || 0;
  const cheer = a.cheer || 0;
  const lookX = a.look || 0;
  const blink = !!a.blinking;
  const time = opts.time || 0;
  const reduce = !!opts.reduceMotion;
  const faceY = FACE_Y.eraser;
  const half = body.half;
  const { rubber } = eraserColours(look, model);
  const stepPhase = a.stepPhase !== undefined ? a.stepPhase : walk;
  const fold = Math.max(0, Math.min(1, a.fold || 0));

  // Rubber squashes more than wood or card: breath is 2% squash on a 3.2 s cycle.
  const sq = a.squash || 0, st = a.stretch || 0, press = a.press || 0, breath = a.breath || 0;
  const idleBreath = reduce ? 0 : Math.sin(time * (TAU / 3.2)) * 0.01;
  const sx = 1 + sq * 0.26 + st * 0.18 + press * 0.14 + breath * 0.01 - idleBreath;
  const sy = 1 - sq * 0.34 + st * 0.3 - press * 0.2 - breath * 0.01 + idleBreath - fold * 0.8;

  c.save();
  if (a.opacity !== undefined && a.opacity < 1) c.globalAlpha *= Math.max(0, a.opacity);
  if (opts.shadow !== false) contactShadow(c, half * 0.7);
  c.rotate(a.tilt || 0);
  c.translate((a.slide || 0) * 6, 0);
  c.rotate(fold * 1.45);
  c.scale(sx, sy);
  c.rotate(lean * 0.5);

  arm(c, -half, ARM_Y.eraser, -1, rubber.lo, rubber.edge, a.armSwing || 0, walk + Math.PI, 0.08 + cheer * 0.55, tool * 0.4, detail);
  feet(c, 22, 0, 8.5, rubber.lo, rubber.edge, stepPhase, walk, detail);
  paintEraserBody(c, model, look, half, detail, opts.rubs);
  rubberMaterialDetails(c, half, detail, opts.rubs);

  sticker(c, look.sticker, 0, body.decal, detail, rubber.edge);
  topper(c, 'eraser', look.topper, 0, body.crown, detail);

  const soft = look.face === 'sleepy';
  brows(c, 0, faceY - 14, 10, mode);
  eye(c, -10.4, faceY, 4.8, 6.6, mode, blink, lookX, -1, soft);
  eye(c, 10.4, faceY, 4.8, 6.6, mode, blink, lookX, 1, soft);
  cheeks(c, 0, faceY + 10, 3.8, rubber.lo, mode);
  mouth(c, 0, faceY + 19, 5.8, soft && mode === 'idle' ? 'sleepy' : mode, look.face === 'gap' && detail >= 3);
  faceExtras(c, { x: 0, y: faceY }, look.face, detail);

  arm(c, half, ARM_Y.eraser, 1, rubber.lo, rubber.edge, (a.armSwing || 0) + Math.sin(time * 16) * tool * 0.45 * (reduce ? 0 : 1), walk + 1.2, tool * 0.4 + cheer * 0.65 + (a.armLift || 0), tool, detail);
  pin(c, -half + 1, ARM_Y.eraser, detail);
  pin(c, half - 1, ARM_Y.eraser, detail);
  c.restore();
}

/* ------------------------------------------------------------------ entry points */
export function drawCharacter(c, kind, look, a = {}, opts = {}) {
  const clean = look || {};
  const detail = opts.detail !== undefined ? opts.detail : detailFor(c, kind === 'eraser' ? 'eraser' : 'pencil');
  const passes = { ...opts, detail };
  if (kind === 'eraser') return drawMo(c, clean, a, passes);
  return drawTilly(c, clean, a, passes);
}

// A small standing portrait used by the phone customiser, the TV's cast cards and the HUD. The
// drawing is scaled to fit `w` × `h` with a margin and stands on its contact shadow.
export function drawPortrait(ctx, kind, look, w, h, a = {}, opts = {}) {
  const full = CHAR_HEIGHT[kind] || CHAR_HEIGHT.pencil;
  const widest = WIDEST[kind] || CHAR_WIDTH_TILES[kind] * CHAR_SCALE;
  const fit = Math.min((h * 0.84) / full, (w * 0.72) / (widest * 2));
  ctx.save();
  ctx.translate(w / 2, h * 0.92);
  ctx.scale(fit, fit);
  drawCharacter(ctx, kind, look, { ...a, lean: 0 }, opts);
  ctx.restore();
}

/* ------------------------------------------------------------------ supporting cast (spec §6.4) */
// Sharp, a round pencil sharpener: a mint disc with a shaving curl and an open-eyed sleepy smile.
export function drawSharp(ctx, x, y, size, a = {}, opts = {}) {
  const s = size / 100;
  const time = opts.time || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(0, Math.sin(time * 1.4) * 1.4);
  contactShadow(ctx, 40);
  // Thickness, mint disc, a lighter top rim and the dark blade slot.
  ctx.save();
  ctx.translate(0, 4);
  ctx.fillStyle = '#1F6B57';
  ctx.beginPath(); ctx.ellipse(0, 0, 42, 38, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#7FD3B4';
  ctx.beginPath(); ctx.ellipse(0, 0, 42, 38, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#A6E5CB';
  ctx.beginPath(); ctx.ellipse(0, -6, 42, 32, 0, 0, TAU); ctx.fill();
  // The blade slot: a navy rectangle with a bright edge.
  ctx.fillStyle = COLORS.graphite;
  ctx.beginPath(); ctx.roundRect(-22, 2, 44, 11, 5); ctx.fill();
  ctx.fillStyle = '#C9D4E2';
  ctx.fillRect(-20, 4, 40, 2.4);
  // Shaving curl hair.
  ctx.strokeStyle = '#F2C9A0';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -28);
  ctx.bezierCurveTo(18, -44, 34, -30, 22, -18);
  ctx.stroke();
  // Sleepy open eyes and a small smile.
  ctx.fillStyle = FACE_INK;
  for (const dx of [-13, 13]) {
    ctx.beginPath(); ctx.ellipse(dx, -10, 4.6, 5.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(dx - 1.4, -12, 1.5, 0, TAU); ctx.fill();
    ctx.fillStyle = FACE_INK;
  }
  ctx.strokeStyle = FACE_INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.quadraticCurveTo(0, 5, 7, 0);
  ctx.stroke();
  ctx.restore();
}

// Dot, a rubber stamp: a wooden knob and a lilac pad, hopping and leaving a print.
export function drawDot(ctx, x, y, size, a = {}, opts = {}) {
  const s = size / 100;
  const time = opts.time || 0;
  const hop = Math.max(0, Math.sin(time * 3));
  ctx.save();
  ctx.translate(x, y - hop * size * 0.12);
  ctx.scale(s, s);
  contactShadow(ctx, 34);
  const print = 0.18 + hop * 0.3;
  ctx.save();
  ctx.globalAlpha = print;
  ctx.fillStyle = '#9B7BFF';
  ctx.beginPath(); ctx.ellipse(0, 40, 34, 8, 0, 0, TAU); ctx.fill();
  ctx.restore();
  // Lilac pad.
  ctx.save();
  ctx.translate(0, 4);
  ctx.fillStyle = '#5B3A6E';
  ctx.beginPath(); ctx.roundRect(-36, 6, 72, 30, 8); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9B7BFF';
  ctx.beginPath(); ctx.roundRect(-36, 6, 72, 30, 8); ctx.fill();
  ctx.fillStyle = '#BFA6FF';
  ctx.fillRect(-32, 9, 64, 7);
  // Wooden knob head.
  ctx.fillStyle = '#8E673F';
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 19, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#D49A62';
  ctx.beginPath(); ctx.ellipse(0, -3, 21, 18, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#EDC194';
  ctx.beginPath(); ctx.ellipse(-5, -7, 11, 9, 0, 0, TAU); ctx.fill();
  // A face: two eyes and a smile, open and friendly.
  ctx.fillStyle = FACE_INK;
  for (const dx of [-7, 7]) {
    ctx.beginPath(); ctx.ellipse(dx, -4, 2.8, 3.4, 0, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = FACE_INK;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.quadraticCurveTo(0, 8, 5, 4);
  ctx.stroke();
  ctx.restore();
}
