/* Pencil & Eraser — the cast (Midnight Reel build spec §3)
 *
 * Rubber-hose: every shape is a flat fill with one ink outline drawn 5 units wide, one shadow shape
 * on its right, one small white highlight on its upper left. Limbs are noodles — a quadratic curve
 * with a gloved hand or a bean shoe on the end. Tilly is a hex pencil, Mo is a worn block eraser in
 * sleeve overalls. Nothing here uses a gradient, a blur or a random number: the boiling line is three
 * fixed offsets swapped eight times a second off the passed-in clock.
 *
 * The public API is unchanged: drawCharacter / drawPortrait paint a role at the origin (feet on y=0,
 * up the negative y axis) with CHAR_SCALE = 140 local units to a tile.
 */
import {
  PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES,
  TOOL_ANCHORS, COLORS, MIDNIGHT,
} from './theme.js';

export { PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES };

const TAU = Math.PI * 2;
export const INK = MIDNIGHT.ink;                       // #1B1410
export const PAPER = '#FFFFFF';
export const PAPER_HI = '#FFFFFF';
export const OUTLINE = MIDNIGHT.outline.character;     // 5 units on characters and hazards
const DETAIL_W = MIDNIGHT.outline.detail;              // 3 units on inner detail
const GLOVE = MIDNIGHT.glove;
const BOOT = MIDNIGHT.boot;
const SOLE = '#3A2318';
const LIMB = '#FFFDF6';   // noodle arms and legs read as white, the same as the gloves
const WOOD = '#E8C39A';
const WOOD_LO = '#C2946A';
const GRAPHITE = '#3B3543';
const GRAPHITE_HI = '#6E6878';
const FERRULE = '#BFC9D6';
const FERRULE_LO = '#8B97A8';
const RUBBER = '#F18CA5';
const RUBBER_LO = '#C85D7B';
const RUBBER_HI = '#FFC0CC';
const PENCIL_ERASER = '#F2A0AE';
const PENCIL_ERASER_LO = '#C8777F';

// The Pencil's lead and the line she draws share one colour (spec §7.2 of the old sheet, kept).
export const INK_COLOUR = {
  graphite: COLORS.graphite, blue: '#2F5BEA', red: '#D63B3B',
  green: '#1E8A5A', violet: '#6B3FA0', sepia: '#7A5230',
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

/* ------------------------------------------------------------------ geometry: faces and bodies */
// §3: Tilly's eyes sit at y = -108, her gloves rest at (±42, -62), her legs at (±12, -36).
// Mo's eyes sit at y = -82, his gloves at (±56, -50), his legs at (±20, -20).
const FACE_Y = { pencil: -108, eraser: -82 };
const REST_HAND = {
  pencil: { x: 42, y: -62 },
  eraser: { x: 56, y: -50 },
};
// The clips in animation-clips.js are authored in Tilly's rest frame; Mo's hands take the delta.
const CLIP_REST = { x: 42, y: -62 };

// `half` is half the body width, `crown` the top of the head, `wood`/`top` the sharpened cone,
// `decal` where a sticker sits, `hip` and `foot` the limb mounts. Every value is in local units.
const PENCIL_BODIES = {
  hb: { label: 'Hex', half: 25, width: 25, crown: -172, top: -130, wood: -164, decal: -96, hip: 12, foot: 16 },
  mech: { label: 'Clicker', half: 24, width: 24, crown: -152, top: -128, wood: -142, decal: -98, hip: 12, foot: 16 },
  carpenter: { label: 'Flat', half: 27, width: 27, crown: -164, top: -128, wood: -156, decal: -100, hip: 13, foot: 17 },
  colour: { label: 'Colour', half: 25, width: 25, crown: -158, top: -128, wood: -150, decal: -92, hip: 12, foot: 16 },
  charcoal: { label: 'Charcoal', half: 26, width: 26, crown: -156, top: -126, wood: -148, decal: -94, hip: 12, foot: 16 },
  redEditor: { label: 'Editor', half: 25, width: 25, crown: -168, top: -132, wood: -160, decal: -98, hip: 12, foot: 16 },
  artist: { label: 'Artist', half: 23, width: 23, crown: -164, top: -128, wood: -156, decal: -100, hip: 11, foot: 15 },
  gold: { label: 'Gold', half: 25, width: 25, crown: -166, top: -132, wood: -158, decal: -98, hip: 12, foot: 16 },
};

// §3: the block is 92 wide (half 46) and runs y = -20 up to -112; the sleeve overalls reach -54.
const ERASER_BODIES = {
  school: { label: 'Block', half: 46, width: 46, crown: -112, bottom: -20, decal: -28, hip: 20, foot: 22 },
  vinyl: { label: 'Snowslab', half: 48, width: 48, crown: -110, bottom: -20, decal: -24, hip: 21, foot: 22 },
  kneaded: { label: 'Dough', half: 50, width: 50, crown: -108, bottom: -20, decal: -26, hip: 22, foot: 23 },
  charcoal: { label: 'Night', half: 42, width: 42, crown: -112, bottom: -20, decal: -26, hip: 19, foot: 21 },
  chalk: { label: 'Board', half: 52, width: 52, crown: -108, bottom: -20, decal: -30, hip: 23, foot: 24 },
  ink: { label: 'Duo', half: 47, width: 47, crown: -110, bottom: -20, decal: -26, hip: 21, foot: 22 },
};

export const BODIES = Object.freeze({
  pencil: Object.freeze(PENCIL_BODIES),
  eraser: Object.freeze(ERASER_BODIES),
});

const PENCIL_FACE = FACE_Y.pencil;
const ERASER_FACE = FACE_Y.eraser;
const PENCIL_BOTTOM = -36;   // pink eraser shorts run -44 to -36, worn like trousers
const FERRULE_BOTTOM = -44;
const FERRULE_TOP = -54;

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
    face: { x: 0, y: ERASER_FACE },
    crown: { x: 0, y: ERASER_BODIES[m].crown },
    decal: { x: 0, y: ERASER_BODIES[m].decal },
    armL: { x: -REST_HAND.eraser.x, y: REST_HAND.eraser.y },
    armR: { x: REST_HAND.eraser.x, y: REST_HAND.eraser.y },
    feet: { x: 0, y: 0 },
  })]))),
});

export const ANCHOR_NAMES = TOOL_ANCHORS;

/* ------------------------------------------------------------------ ink primitives */
// Fill first, then stroke the same path: the ink sits half inside the shape at 5 units, which is the
// weight the spec asks for on characters and hazards.
function inked(c, build, colour, weight = OUTLINE) {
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

// A flat shape with no outline of its own: shadow facets, highlights, soles, teeth.
function facet(c, build, colour) {
  c.beginPath();
  build(c);
  c.fillStyle = colour;
  c.fill();
}

function detailLine(c, build, weight = DETAIL_W, colour = INK, alpha = 1) {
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
function shadeRight(c, build, colour, half, top, bottom) {
  c.save();
  c.beginPath();
  c.rect(half * 0.34, top - 6, half * 2, bottom - top + 12);
  c.clip();
  facet(c, build, colour);
  c.restore();
}

// One small highlight on the upper left: a short flat bar, never a gradient.
function highlight(c, x, y, w, h, alpha = 0.4) {
  c.save();
  c.globalAlpha *= alpha;
  facet(c, (q) => q.roundRect(x, y, w, h, h / 2), PAPER);
  c.restore();
}

// A noodle: quadratic between two joints, ink rim of 5 units either side of an 8-unit limb.
function noodle(c, x0, y0, x1, y1, bend, colour = LIMB, width = 8) {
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
  pass(width + OUTLINE * 2, INK);
  pass(width, colour);
}

function fillPts(c, pts, colour) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

function fillPath(c, path, colour) {
  c.beginPath();
  path(c);
  c.fillStyle = colour;
  c.fill();
}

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

function topper(c, role, id, x, y, detail, time = 0) {
  if (!id || id === 'none' || detail < 2) return;
  c.save();
  c.translate(x, y + 4);
  // §5's hats are worn, not balanced: they sit a little lower and a little larger than the card
  // toppers that were designed to perch on the very tip.
  const worn = id === 'bowler' || id === 'aviator' || id === 'chef' || id === 'pirate' || id === 'crown';
  if (worn) { c.translate(0, 4); c.scale(1.12, 1.12); }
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
  } else if (id === 'bowler') {
    // §5: a bowler — a dome, a wide brim, and a quiet band.
    under([[-21, 3], [21, 3], [18, 8], [-18, 8]], '#2A2430');
    flat([[-21, 3], [21, 3], [18, 8], [-18, 8]], '#4A4356');
    under([[-13, 4], [-12, -12], [0, -17], [12, -12], [13, 4]], '#3B3543');
    flat([[-13, 4], [-12, -12], [0, -17], [12, -12], [13, 4]], '#575060');
    facet(c, (q) => q.rect(-13, -1, 26, 4.5), '#221C26');
    highlight(c, -7, -10, 5, 7, 0.35);
  } else if (id === 'aviator') {
    // A leather cap with goggles and a scarf that flaps with the frame clock.
    under([[-13, 2], [-12, -10], [0, -15], [12, -10], [13, 2]], '#5B3B26');
    flat([[-13, 2], [-12, -10], [0, -15], [12, -10], [13, 2]], '#7A5134');
    c.fillStyle = '#2F5BEA';
    c.beginPath(); c.arc(-7, -2, 5, 0, TAU); c.fill();
    c.beginPath(); c.arc(6, -2, 5, 0, TAU); c.fill();
    c.fillStyle = '#BFD4FF';
    c.beginPath(); c.arc(-7, -2, 2.6, 0, TAU); c.fill();
    c.beginPath(); c.arc(6, -2, 2.6, 0, TAU); c.fill();
    const flap = Math.sin(time * 6) * 3;   // the scarf flaps on its own clock
    if (detail >= 2) {
      // The scarf trails behind the crown, in three folded lengths.
      c.fillStyle = '#E9B84A';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-12 + i * 1.5, 2 + i * 2);
        c.quadraticCurveTo(-22 - i * 5 + flap, 1 + i * 3, -30 - i * 4, 6 + i * 4);
        c.quadraticCurveTo(-22 - i * 5, 6 + i * 4, -12 + i * 1.5, 6 + i * 2);
        c.closePath();
        c.fill();
      }
    }
  } else if (id === 'chef') {
    // A toque: one tall crown of cloth over a band, drawn as a single silhouette so it reads at
    // gameplay size instead of three loose bubbles.
    c.fillStyle = '#FBF8F1';
    c.strokeStyle = '#2A2430';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-13, 3);
    c.quadraticCurveTo(-20, -6, -14, -14);
    c.quadraticCurveTo(-10, -24, 0, -23);
    c.quadraticCurveTo(10, -24, 14, -14);
    c.quadraticCurveTo(20, -6, 13, 3);
    c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = '#E7E2D6';
    c.fillRect(-14, 0, 28, 5);
    c.strokeStyle = '#2A2430'; c.lineWidth = 2;
    c.strokeRect(-14, 0, 28, 5);
  } else if (id === 'pirate') {
    // A tricorn with a skull tick and a feather.
    under([[-17, 4], [-6, -12], [6, -12], [17, 4], [0, 0]], '#1F2430');
    flat([[-17, 4], [-6, -12], [6, -12], [17, 4], [0, 0]], '#2C3446');
    c.fillStyle = '#F7F4EC';
    c.beginPath(); c.arc(0, -4.5, 3.2, 0, TAU); c.fill();
    c.fillStyle = '#2C3446';
    c.beginPath(); c.arc(-1.1, -5.2, 0.9, 0, TAU); c.fill();
    c.beginPath(); c.arc(1.1, -5.2, 0.9, 0, TAU); c.fill();
    c.fillStyle = '#C8453E';
    c.beginPath();
    c.moveTo(12, -6); c.quadraticCurveTo(20, -12, 18, -20); c.quadraticCurveTo(13, -12, 9, -7);
    c.closePath(); c.fill();
  } else if (id === 'crown') {
    // A gold crown: five points, a jewelled band.
    under([[-14, 3], [-11, -9], [-6, -3], [0, -13], [6, -3], [11, -9], [14, 3]], '#B4862A');
    flat([[-14, 3], [-11, -9], [-6, -3], [0, -13], [6, -3], [11, -9], [14, 3]], '#E9B84A');
    c.fillStyle = '#C8453E';
    for (const dx of [-8, 0, 8]) { c.beginPath(); c.arc(dx, 0, 2.4, 0, TAU); c.fill(); }
    highlight(c, -8, -6, 4, 5, 0.55);
  }
  c.restore();
}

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

/* ------------------------------------------------------------------ gloves and shoes */
// Angles run clockwise from straight up. `l` is finger length beyond the palm, `w` its width.
const GLOVE_SHAPES = {
  open: [{ a: -0.66, l: 16, w: 6.1 }, { a: -0.2, l: 19, w: 6.5 }, { a: 0.3, l: 17, w: 6.1 }, { a: 1.15, l: 12, w: 6.4 }],
  fist: [{ a: -0.5, l: 5, w: 6.4 }, { a: 0, l: 5, w: 6.6 }, { a: 0.5, l: 5, w: 6.2 }, { a: 1.25, l: 11, w: 6.8 }],
  point: [{ a: -0.08, l: 23, w: 6.4 }, { a: 0.95, l: 12, w: 6.4 }],
  grip: [{ a: -0.6, l: 9, w: 6.2 }, { a: -0.1, l: 9, w: 6.4 }, { a: 0.4, l: 8, w: 6 }, { a: 1.2, l: 13, w: 6.6 }],
  splay: [{ a: -0.95, l: 14, w: 5.7 }, { a: -0.5, l: 18, w: 5.9 }, { a: -0.05, l: 19, w: 6.1 }, { a: 0.42, l: 19, w: 6 }, { a: 0.95, l: 13, w: 6.1 }],
  thumb: [{ a: -0.1, l: 6, w: 6.2 }, { a: 0.4, l: 6, w: 6 }, { a: 1.35, l: 21, w: 7 }],
};

// §5 glove styles. Same hand underneath, so every pose still reads; only the material changes.
export const GLOVE_STYLES = Object.freeze({
  white: Object.freeze({ fill: GLOVE, cuff: null, knit: false }),
  mitten: Object.freeze({ fill: '#E3C7AE', cuff: '#B6543F', knit: true }),
  boxing: Object.freeze({ fill: '#C8453E', cuff: '#8E2B26', knit: false }),
  magician: Object.freeze({ fill: '#F7F3E9', cuff: '#221C18', knit: false }),
  gold: Object.freeze({ fill: '#E9B84A', cuff: '#B4862A', knit: false }),
});

// Palm r = 11, three fingers and a thumb, a flared cuff with two stitch lines (spec §3).
function glove(c, x, y, angle, shape = 'open', detail = 3, scale = 0.88, style = 'white') {
  if (style === 'boxing') { boxingGlove(c, x, y, angle, scale, detail); return; }
  if (style === 'mitten') { mittenGlove(c, x, y, angle, scale, detail); return; }
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  const fingers = GLOVE_SHAPES[shape] || GLOVE_SHAPES.open;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  c.beginPath();
  for (const f of fingers) {
    const dx = Math.sin(f.a);
    const dy = -Math.cos(f.a);
    const bx = dx * 7;
    const by = dy * 7;
    const ex = dx * (7 + f.l);
    const ey = dy * (7 + f.l);
    const rot = Math.atan2(ey - by, ex - bx);
    c.save();
    c.translate((bx + ex) / 2, (by + ey) / 2);
    c.rotate(rot);
    c.roundRect(-f.l / 2, -f.w / 2, f.l, f.w, f.w / 2);
    c.restore();
  }
  c.moveTo(11, 0);
  c.arc(0, 0, 11, 0, TAU);
  c.roundRect(-10.5, 8, 21, 12, 4);           // flared cuff
  c.lineWidth = OUTLINE;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
  c.fillStyle = st.fill;
  c.fill();
  if (st.cuff) {
    // A cuff in a second colour: the magician's black band, the golden glove's brass ring.
    facet(c, (q) => q.roundRect(-10.5, 12, 21, 8, 3.4), st.cuff);
  }
  if (detail >= 3) {
    detailLine(c, (q) => {
      q.moveTo(-6, 12.5);
      q.lineTo(6, 12.5);
      q.moveTo(-5, 16.5);
      q.lineTo(5, 16.5);
    }, 2.4, INK, 0.55);
    if (style === 'gold') highlight(c, -7, 3, 5, 4, 0.6);
    if (style === 'magician') facet(c, (q) => q.arc(3.5, 2, 1.5, 0, TAU), '#E9B84A');
  }
  c.restore();
}

// A wool mitten: one fat pocket, a thumb, and three knitted ribs on the cuff.
function mittenGlove(c, x, y, angle, scale, detail) {
  const st = GLOVE_STYLES.mitten;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  inked(c, (q) => {
    q.moveTo(-9, 6);
    q.quadraticCurveTo(-13, -8, -6, -14);
    q.quadraticCurveTo(0, -18, 7, -13);
    q.quadraticCurveTo(13, -8, 11, 2);
    q.quadraticCurveTo(10, 9, 2, 10);
    q.quadraticCurveTo(-6, 10, -9, 6);
    q.closePath();
  }, st.fill);
  // The thumb, tucked to the side of the pocket.
  inked(c, (q) => {
    q.moveTo(-8, 1);
    q.quadraticCurveTo(-15, -1, -15, -6);
    q.quadraticCurveTo(-13, -9, -8, -6);
    q.closePath();
  }, st.fill);
  facet(c, (q) => q.roundRect(-10, 7, 21, 9, 4), st.cuff);
  if (detail >= 2) {
    detailLine(c, (q) => {
      for (const dx of [-6, 0, 6]) { q.moveTo(dx, 8.5); q.lineTo(dx, 14.5); }
    }, 2, INK, 0.5);
  }
  c.restore();
}

// A boxing glove: one padded fist, a cuff and laces. It hides the fingers, as a real one would.
function boxingGlove(c, x, y, angle, scale, detail) {
  const st = GLOVE_STYLES.boxing;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale * 1.05, scale * 1.05);
  inked(c, (q) => {
    q.moveTo(-11, 8);
    q.quadraticCurveTo(-15, -6, -7, -15);
    q.quadraticCurveTo(2, -21, 10, -13);
    q.quadraticCurveTo(15, -6, 12, 3);
    q.quadraticCurveTo(9, 10, -1, 10);
    q.quadraticCurveTo(-8, 10, -11, 8);
    q.closePath();
  }, st.fill);
  // The thumb pad sits across the front.
  inked(c, (q) => {
    q.moveTo(4, -4);
    q.quadraticCurveTo(14, -2, 13, 5);
    q.quadraticCurveTo(10, 8, 4, 6);
    q.closePath();
  }, st.fill);
  facet(c, (q) => q.roundRect(-11, 7, 23, 8, 3.6), st.cuff);
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(-4, 2); q.lineTo(3, -3);
      q.moveTo(-2, 5); q.lineTo(5, 0);
    }, 2.2, '#FFF9EE', 0.85);
    highlight(c, -6, -9, 6, 4, 0.4);
  }
  c.restore();
}

// §5 shoe styles. `classic` is the bean boot the game has always drawn; the other four keep the same
// footprint so a walk cycle can swap them without the legs moving.
export const SHOE_STYLES = Object.freeze(['classic', 'sneakers', 'galoshes', 'skates', 'clown']);

// Bean shoe: 30 wide of ink and leather, sitting on a 4-unit sole. Toe points `dir`.
function shoe(c, x, y, dir, colour = BOOT, detail = 3, style = 'classic', time = 0) {
  if (style === 'sneakers') { sneaker(c, x, y, dir, detail); return; }
  if (style === 'galoshes') { galosh(c, x, y, dir, detail); return; }
  if (style === 'skates') { skate(c, x, y, dir, detail, time); return; }
  if (style === 'clown') { clownShoe(c, x, y, dir, detail); return; }
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  inked(c, (q) => {
    q.moveTo(-13, -10);
    q.quadraticCurveTo(-15, -2, -5, -1.5);
    q.lineTo(11, -1.5);
    q.quadraticCurveTo(19, -3, 18, -9);
    q.quadraticCurveTo(16, -14, 6, -14);
    q.lineTo(-5, -14);
    q.quadraticCurveTo(-13, -14, -13, -10);
    q.closePath();
  }, colour);
  facet(c, (q) => q.roundRect(-14, -4.5, 33, 4.5, 2.2), SOLE);
  if (detail >= 3) {
    detailLine(c, (q) => {
      q.moveTo(-5, -9.5);
      q.lineTo(4, -9.5);
      q.moveTo(-4, -6);
      q.lineTo(5, -6);
    }, 2.4, INK, 0.6);
    highlight(c, -10, -12, 8, 3, 0.35);
  }
  c.restore();
}

// Canvas plimsolls: a low cut, a toe cap and two laces.
function sneaker(c, x, y, dir, detail) {
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  inked(c, (q) => {
    q.moveTo(-12, -8);
    q.quadraticCurveTo(-14, -2, -4, -1.5);
    q.lineTo(12, -1.5);
    q.quadraticCurveTo(18, -3, 17, -7);
    q.quadraticCurveTo(15, -11, 5, -11);
    q.lineTo(-5, -11);
    q.quadraticCurveTo(-11, -11, -12, -8);
    q.closePath();
  }, '#F2EFE6');
  facet(c, (q) => q.roundRect(-13, -4, 32, 4, 2), '#CFC7B6');
  if (detail >= 2) {
    facet(c, (q) => q.ellipse(11, -5, 6, 3, -0.12, 0, TAU), '#D8D2C4');   // toe cap
    detailLine(c, (q) => {
      q.moveTo(-3, -9); q.lineTo(6, -5);
      q.moveTo(-1, -8); q.lineTo(7, -4);
    }, 2.2, INK, 0.7);
  }
  c.restore();
}

// A rubber boot: tall shaft, a rolled rim and a buckle.
function galosh(c, x, y, dir, detail) {
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  inked(c, (q) => {
    q.moveTo(-11, -22);
    q.lineTo(-11, -2);
    q.lineTo(12, -2);
    q.quadraticCurveTo(18, -3, 17, -8);
    q.quadraticCurveTo(15, -13, 6, -13);
    q.lineTo(2, -22);
    q.closePath();
  }, '#3E7A5E');
  facet(c, (q) => q.roundRect(-13, -4.5, 32, 4.5, 2.2), '#2B3A33');
  if (detail >= 2) {
    facet(c, (q) => q.roundRect(-12.5, -25, 13, 5, 2.4), '#2F5E48');   // the rim
    facet(c, (q) => q.roundRect(-10, -20, 4, 3.4, 1.2), '#E9B84A');    // buckle
    highlight(c, -8, -20, 5, 12, 0.3);
  }
  c.restore();
}

// Roller skates: the boot, a chassis, and four wheels that turn while the character walks.
function skate(c, x, y, dir, detail, time) {
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  inked(c, (q) => {
    q.moveTo(-11, -18);
    q.lineTo(-11, -6);
    q.lineTo(11, -6);
    q.quadraticCurveTo(17, -7, 16, -12);
    q.quadraticCurveTo(14, -16, 5, -16);
    q.lineTo(1, -18);
    q.closePath();
  }, '#F6EFE2');
  if (detail >= 2) {
    detailLine(c, (q) => { q.moveTo(-8, -13); q.lineTo(4, -13); }, 2.2, INK, 0.6);
  }
  facet(c, (q) => q.roundRect(-13, -6, 30, 4, 1.6), '#BFC9D6');        // chassis
  const spin = time * 9;
  for (const wheel of [[-8, -1], [7, -1]]) {
    facet(c, (q) => q.arc(wheel[0], wheel[1], 4, 0, TAU), '#F18CA5');
    c.save();
    c.translate(wheel[0], wheel[1]);
    c.rotate(spin);
    detailLine(c, (q) => { q.moveTo(-2.6, 0); q.lineTo(2.6, 0); q.moveTo(0, -2.6); q.lineTo(0, 2.6); }, 1.6, INK, 0.8);
    c.restore();
  }
  c.restore();
}

// A clown shoe: long, floppy, curling at the toe, with a pompom on the end.
function clownShoe(c, x, y, dir, detail) {
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  inked(c, (q) => {
    q.moveTo(-11, -9);
    q.quadraticCurveTo(-13, -1, -3, 0);
    q.lineTo(18, 0);
    q.quadraticCurveTo(27, -1, 26, -8);
    q.quadraticCurveTo(25, -13, 16, -11);
    q.quadraticCurveTo(6, -16, -4, -16);
    q.quadraticCurveTo(-11, -16, -11, -9);
    q.closePath();
  }, '#C8453E');
  facet(c, (q) => q.roundRect(-12, -3, 40, 3.4, 1.6), '#7E2A26');
  if (detail >= 2) {
    facet(c, (q) => q.arc(26.5, -9, 4.2, 0, TAU), '#E9B84A');   // pompom
    detailLine(c, (q) => { q.moveTo(-2, -8); q.lineTo(12, -6); }, 2, '#FFF9EE', 0.7);
  }
  c.restore();
}

/* ------------------------------------------------------------------ pie eyes, brows, mouths */
// Pie eye: 14 wide by 21 tall white, an 8×13 pupil, and a 40° wedge cut out of the pupil's top left.
function eye(c, x, y, lookX, lookY, mode, detail, side) {
  if (mode === 'closed' || mode === 'happy') {
    detailLine(c, (q) => {
      q.arc(x, y + 2, 7.5, Math.PI * 1.08, Math.PI * 1.92);
    }, 4);
    return;
  }
  if (mode === 'x') {
    detailLine(c, (q) => {
      q.moveTo(x - 6, y - 7);
      q.lineTo(x + 6, y + 7);
      q.moveTo(x + 6, y - 7);
      q.lineTo(x - 6, y + 7);
    }, 4);
    return;
  }
  const tall = detail >= 2 ? 1 : 0.8;
  if (mode === 'star') {
    inked(c, (q) => q.ellipse(x, y, 7, 10.5 * tall, 0, 0, TAU), PAPER, DETAIL_W);
    starPupil(c, x + clamp(lookX, -1, 1) * 1.6, y + clamp(lookY, -1, 1) * 2.4, 5.2);
    return;
  }
  inked(c, (q) => q.ellipse(x, y, 7, 10.5 * tall, 0, 0, TAU), PAPER, DETAIL_W);
  const px = x + clamp(lookX, -1, 1) * 2.4;
  const py = y + clamp(lookY, -1, 1) * 3.4;
  facet(c, (q) => q.ellipse(px, py, 4, 6.5 * tall, 0, 0, TAU), INK);
  if (detail >= 2) {
    const a = -Math.PI * 0.72;
    facet(c, (q) => {
      q.moveTo(px, py);
      q.arc(px, py, 6.8, a - 0.35, a + 0.35);
      q.closePath();
    }, PAPER);
  }
  // A fingertip of white in the wedge keeps the eye alive at gameplay detail.
  facet(c, (q) => q.arc(px + side * 1.6, py - 2.2, 1.3, 0, TAU), PAPER);
}

// A star-struck pupil: the same white eye, with a five-point star where the pupil would be.
function starPupil(c, x, y, r) {
  const path = (q) => {
    q.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.44 : r;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) q.moveTo(px, py); else q.lineTo(px, py);
    }
    q.closePath();
  };
  // A gold star with an ink edge: it has to read as a pupil, so it keeps the eye's own contrast.
  path(c);
  c.fillStyle = '#E9B84A';
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.fill();
  c.stroke();
}

// Shades: one dark bar with two lenses, put on over the eyes. The brows stay on top of it.
function shades(c, gap, y, lookX, lookY, detail) {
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
    // A shine line that follows where they are looking.
    detailLine(c, (q) => {
      q.moveTo(-gap - 6 + lookX * 2, y - 4);
      q.lineTo(-gap + 1 + lookX * 2, y - 4);
      q.moveTo(gap - 6 + lookX * 2, y - 4);
      q.lineTo(gap + 1 + lookX * 2, y - 4);
    }, 2, '#FFFFFF', 0.75);
  }
  c.restore();
}

// A monocle: a brass ring round the right eye and a chain to the cheek.
function monocle(c, gap, y, detail) {
  c.save();
  // An ink ring with a brass inner ring, so it survives the outline colour around the face.
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.beginPath();
  c.arc(gap, y, 13.5, 0, TAU);
  c.stroke();
  c.strokeStyle = '#E9B84A';
  c.lineWidth = 2.4;
  c.beginPath();
  c.arc(gap, y, 13.5, 0, TAU);
  c.stroke();
  // The chain: a dotted arc down to the cheek.
  c.strokeStyle = '#C9A24A';
  c.lineWidth = 1.6;
  c.setLineDash && c.setLineDash([2.2, 2.6]);
  c.beginPath();
  c.moveTo(gap + 12, y + 6);
  c.quadraticCurveTo(gap + 18, y + 16, gap + 9, y + 21);
  c.stroke();
  c.setLineDash && c.setLineDash([]);
  if (detail >= 2) facet(c, (q) => q.arc(gap + 6, y - 6, 2, 0, TAU), '#FFF9EE');
  c.restore();
}

const BROW_ANGLE = { flat: 0, up: -0.16, down: 0.22, worried: -0.3, angry: 0.4 };

// Brows float 4 units thick, clear of the eye: they are the whole expression at a glance.
function brow(c, x, y, mode, side, detail) {
  if (detail < 2) return;
  const tilt = BROW_ANGLE[mode] ?? 0;
  c.save();
  c.translate(x, y);
  c.rotate(side * tilt);
  detailLine(c, (q) => {
    q.moveTo(-7, 0);
    q.quadraticCurveTo(0, -3.4, 7, 0);
  }, 4);
  c.restore();
}

// Six mouths (spec §3): smile, grin, o, wobble, grit, sly — plus a small x for the hurt frame.
function mouth(c, x, y, mode, detail) {
  if (detail < 1) return;
  c.save();
  c.translate(x, y);
  mouthShape(c, mode, detail);
  c.restore();
}

function mouthShape(c, mode, detail) {
  if (mode === 'grin') {
    inked(c, (q) => {
      q.moveTo(-11, -1);
      q.quadraticCurveTo(0, 15, 11, -1);
      q.closePath();
    }, PAPER, DETAIL_W);
    if (detail >= 2) {
      detailLine(c, (q) => {
        q.moveTo(-11, -1);
        q.lineTo(11, -1);
      }, 2.6);
      facet(c, (q) => {
        q.moveTo(-6, 8);
        q.quadraticCurveTo(0, 12, 6, 8);
        q.quadraticCurveTo(0, 5, -6, 8);
      }, '#E4645C');
    }
    return;
  }
  if (mode === 'o') {
    inked(c, (q) => q.ellipse(0, 2, 5.4, 6.6, 0, 0, TAU), '#E4645C', DETAIL_W);
    return;
  }
  if (mode === 'grit') {
    inked(c, (q) => q.roundRect(-11, -3, 22, 9, 4), PAPER, DETAIL_W);
    if (detail >= 2) {
      detailLine(c, (q) => {
        q.moveTo(-6, -3);
        q.lineTo(-6, 6);
        q.moveTo(0, -3);
        q.lineTo(0, 6);
        q.moveTo(6, -3);
        q.lineTo(6, 6);
      }, 2.2, INK, 0.7);
    }
    return;
  }
  if (mode === 'wobble') {
    detailLine(c, (q) => {
      q.moveTo(-10, 1);
      q.quadraticCurveTo(-6, -3, -2, 1);
      q.quadraticCurveTo(2, 5, 6, 1);
      q.quadraticCurveTo(9, -2, 11, 0);
    }, 3.4);
    return;
  }
  if (mode === 'sly') {
    detailLine(c, (q) => {
      q.moveTo(-10, 2);
      q.quadraticCurveTo(0, 9, 12, -2);
    }, 3.4);
    return;
  }
  if (mode === 'x') {
    detailLine(c, (q) => {
      q.moveTo(-6, -3);
      q.lineTo(6, 5);
      q.moveTo(6, -3);
      q.lineTo(-6, 5);
    }, 3.2);
    return;
  }
  detailLine(c, (q) => {
    q.moveTo(-9, 0);
    q.quadraticCurveTo(0, 9, 9, 0);
  }, 3.4);
}

const MOUTH_FOR = {
  idle: 'smile', happy: 'grin', cheer: 'grin', curious: 'o', eager: 'grin', focus: 'grit',
  confused: 'wobble', startled: 'o', frustrated: 'wobble', hurt: 'x',
};
// The animation manager's long-standing mouth id is 'neutral'; clips name the six real mouths.
const MOUTH_ALIAS = {
  neutral: null, smile: 'smile', grin: 'grin', open: 'o', o: 'o', grit: 'grit',
  wobble: 'wobble', sly: 'sly', x: 'x', hurt: 'x', tongue: 'grin', ooh: 'o',
};
const BROW_FOR = {
  idle: 'flat', happy: 'up', cheer: 'up', curious: 'up', eager: 'up', focus: 'down',
  confused: 'worried', startled: 'up', frustrated: 'angry', hurt: 'worried',
};

function face(c, kind, p, look, detail) {
  const y = kind === 'eraser' ? ERASER_FACE : PENCIL_FACE;
  const gap = kind === 'eraser' ? 13 : 11;
  const lookX = clamp(num(p.lookX, 0), -1, 1);
  const lookY = clamp(num(p.lookY, 0), -1, 1);
  const mode = p.blink ? 'closed' : (p.eyes || 'dot');
  // §5 eyes: pie is the face the game has always drawn. The other three are put on over it, so a
  // blink still reads and a hurt 'x' still wins.
  const style = (look && look.eyes) || 'pie';
  if (style === 'shades') {
    shades(c, gap, y, lookX, lookY, detail);
  } else {
    for (const side of [-1, 1]) {
      eye(c, side * gap, y, lookX * side, lookY, mode === 'closed' ? mode : (style === 'starstruck' ? 'star' : mode), detail, side);
    }
    if (style === 'monocle') monocle(c, gap, y, detail);
  }
  brow(c, -gap, y - 20, p.brow || 'flat', -1, detail);
  brow(c, gap, y - 20, p.brow || 'flat', 1, detail);
  mouth(c, 0, y + 18, p.mouth || 'smile', detail);
  // Two flat rose cheeks: the only other colour on the face.
  if (detail >= 2) {
    c.save();
    c.globalAlpha *= 0.55;
    for (const side of [-1, 1]) facet(c, (q) => q.ellipse(side * (gap + 9), y + 12, 4.4, 2.8, 0, 0, TAU), MIDNIGHT.rose);
    c.restore();
  }
  faceExtras(c, { x: 0, y }, look && look.face, detail);
}

/* ------------------------------------------------------------------ the two leads */
// Tilly: hex barrel, wood cone, graphite tip with a cowlick, ferrule, pink eraser shorts.
function drawTilly(c, look, body, p, detail, time, opts) {
  const finish = PENCIL_FINISH[(look && look.finish) || 'honey'] || PENCIL_FINISH.honey;
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const half = body.half;
  const top = body.top;
  const wood = body.wood;
  const crown = body.crown;
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const tipShift = lean * 0.55;
  const hands = handPoints('pencil', p, lean, detail);
  const feetPose = footPoints(p, foot, 16);

  // Back arm, then legs, then the body: the spec's draw order.
  armTo(c, 'pencil', hands.left, -1, body, detail, gloves);
  legTo(c, hip, PENCIL_BOTTOM, feetPose.left, -1, detail, shoes, time);
  legTo(c, hip, PENCIL_BOTTOM, feetPose.right, 1, detail, shoes, time);

  const barrel = (q) => {
    q.moveTo(-half, FERRULE_TOP);
    q.lineTo(-half + tipShift * 0.5, top);
    q.lineTo(-half * 0.78 + tipShift, top);
    q.lineTo(half * 0.78 + tipShift, top);
    q.lineTo(half + tipShift * 0.5, top);
    q.lineTo(half, FERRULE_TOP);
    q.closePath();
  };
  inked(c, barrel, finish.mid);
  shadeRight(c, barrel, finish.lo, half + tipShift * 0.6, top, FERRULE_TOP);
  // Two ink facet lines read the hex barrel without shading it.
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(-half * 0.42, FERRULE_TOP + 2);
      q.lineTo(-half * 0.42 + tipShift * 0.86, top - 2);
      q.moveTo(half * 0.42, FERRULE_TOP + 2);
      q.lineTo(half * 0.42 + tipShift * 0.86, top - 2);
    }, 2.6, INK, 0.75);
  }
  highlight(c, -half * 0.66, top + 14, half * 0.2, 34, 0.45);
  pencilMaterialDetails(c, half, detail, time, !!(opts.reduceMotion || opts.reduce));

  // Pink eraser shorts, worn like trousers over the bottom of the barrel.
  inked(c, (q) => {
    q.moveTo(-half * 0.94, PENCIL_BOTTOM);
    q.lineTo(-half * 0.94, FERRULE_BOTTOM - 1);
    q.lineTo(half * 0.94, FERRULE_BOTTOM - 1);
    q.lineTo(half * 0.94, PENCIL_BOTTOM);
    q.closePath();
  }, PENCIL_ERASER);
  shadeRight(c, (q) => q.rect(half * 0.3, FERRULE_BOTTOM - 2, half, 12), PENCIL_ERASER_LO, 0, FERRULE_BOTTOM - 2, PENCIL_BOTTOM);

  // Ferrule band with two quiet ridges.
  inked(c, (q) => q.rect(-half * 0.94, FERRULE_TOP, half * 1.88, FERRULE_BOTTOM - FERRULE_TOP), FERRULE);
  facet(c, (q) => q.rect(half * 0.34, FERRULE_TOP, half * 0.6, FERRULE_BOTTOM - FERRULE_TOP), FERRULE_LO);
  detailLine(c, (q) => {
    q.moveTo(-half * 0.9, FERRULE_TOP + 3);
    q.lineTo(half * 0.9, FERRULE_TOP + 3);
    q.moveTo(-half * 0.9, FERRULE_BOTTOM - 3);
    q.lineTo(half * 0.9, FERRULE_BOTTOM - 3);
  }, 2.4, INK, 0.65);

  // Sharpened wood cone.
  const cone = (q) => {
    q.moveTo(-half, top);
    q.lineTo(-7 + tipShift, wood);
    q.lineTo(7 + tipShift, wood);
    q.lineTo(half, top);
    q.closePath();
  };
  inked(c, cone, WOOD);
  facet(c, (q) => {
    q.moveTo(half * 0.2, top);
    q.lineTo(7 + tipShift, wood);
    q.lineTo(half, top);
    q.closePath();
  }, WOOD_LO);
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(-half * 0.4, top - 6);
      q.quadraticCurveTo(-half * 0.2, (top + wood) / 2, -6 + tipShift, wood + 4);
      q.moveTo(half * 0.28, top - 10);
      q.quadraticCurveTo(half * 0.2, (top + wood) / 2, 6 + tipShift, wood + 6);
    }, 2.4, INK, 0.55);
  }

  // Graphite tip, drawn as a floppy cowlick that lags the lean.
  if (p.smearTips) {
    for (let i = 1; i <= 2; i++) {
      c.save();
      c.globalAlpha *= 0.22;
      facet(c, (q) => {
        q.moveTo(-6 + tipShift, wood);
        q.quadraticCurveTo(tipShift + i * 10, wood - 16, tipShift + i * 16, crown + i * 6);
        q.quadraticCurveTo(tipShift + 4, wood - 4, 6 + tipShift, wood);
      }, GRAPHITE);
      c.restore();
    }
  }
  const tip = (q) => {
    q.moveTo(-6 + tipShift, wood);
    q.quadraticCurveTo(tipShift - 2, wood - 16, tipShift + 3, crown);
    q.quadraticCurveTo(tipShift + 6, wood - 12, 6 + tipShift, wood);
    q.closePath();
  };
  inked(c, tip, GRAPHITE);
  facet(c, (q) => {
    q.moveTo(0 + tipShift, wood - 6);
    q.quadraticCurveTo(tipShift + 3, wood - 16, tipShift + 3, crown);
    q.quadraticCurveTo(tipShift + 5, wood - 14, 5 + tipShift, wood - 5);
    q.closePath();
  }, GRAPHITE_HI);
  // The cowlick: one curl of graphite over the point.
  detailLine(c, (q) => {
    q.moveTo(tipShift + 2, crown + 10);
    q.quadraticCurveTo(tipShift + 16, crown + 2, tipShift + 13, crown - 6);
  }, 3.2, INK);

  if (!p.smear) {
    face(c, 'pencil', p, look, detail);
    accessories(c, 'pencil', look, body, detail, time);
  }

  // The front arm comes last so the glove always reads against the body.
  armTo(c, 'pencil', hands.right, 1, body, detail, gloves);
}

// Mo: a worn block eraser in sleeve overalls, with a chewed corner and crumbs in the pocket.
function drawMo(c, look, body, p, detail, time, opts) {
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const sleeve = ERASER_SLEEVE[(look && look.sleeve) || 'pearl'] || ERASER_SLEEVE.pearl;
  const half = body.half;
  const top = body.crown;
  const bottom = body.bottom;
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const shift = lean * 0.5;
  const hands = handPoints('eraser', p, lean, detail);
  const feetPose = footPoints(p, foot, 14);

  armTo(c, 'eraser', hands.left, -1, body, detail, gloves);
  legTo(c, hip, body.bottom, feetPose.left, -1, detail, shoes, time);
  legTo(c, hip, body.bottom, feetPose.right, 1, detail, shoes, time);

  // The block: 92 wide of rubber, top corners rounded, the right one chewed.
  const slab = (q) => {
    q.moveTo(-half, bottom);
    q.lineTo(-half + shift * 0.4, top + 26);
    q.quadraticCurveTo(-half + shift * 0.4, top, -half * 0.4 + shift, top);
    q.lineTo(half * 0.34 + shift, top);
    q.quadraticCurveTo(half + shift * 0.3, top, half + shift * 0.3, top + 22);
    q.lineTo(half, bottom);
    q.closePath();
  };
  inked(c, slab, RUBBER);
  shadeRight(c, slab, RUBBER_LO, half + shift * 0.3, top, bottom);
  highlight(c, -half * 0.62, top + 12, half * 0.22, 26, 0.34);
  rubberMaterialDetails(c, half, detail, opts.rubs);

  // The chewed corner: three gouges bitten out of the top right edge, drawn flat.
  if (detail >= 2) {
    const bx = half * 0.62 + shift * 0.28;
    const by = top + 10;
    for (let i = 0; i < 3; i++) {
      facet(c, (q) => q.arc(bx + i * 7, by - i * 1.6, 5.2, 0, TAU), RUBBER_LO);
      detailLine(c, (q) => q.arc(bx + i * 7, by - i * 1.6, 5.2, Math.PI * 0.9, Math.PI * 2.0), 3);
    }
  }

  // Sleeve overalls from the bottom up to -54, straps to the shoulders, buttons and a pocket.
  const overall = (q) => {
    q.moveTo(-half, bottom);
    q.lineTo(-half * 0.98, FERRULE_TOP);
    q.lineTo(half * 0.98, FERRULE_TOP);
    q.lineTo(half, bottom);
    q.closePath();
  };
  inked(c, overall, sleeve.mid);
  facet(c, (q) => q.rect(half * 0.3, FERRULE_TOP, half * 0.68, bottom - FERRULE_TOP), sleeve.lo);
  // Straps.
  const strapTop = top + 18;
  inked(c, (q) => {
    q.moveTo(-half * 0.86, FERRULE_TOP);
    q.quadraticCurveTo(-half * 0.8, strapTop + 6, -half * 0.7, strapTop);
    q.lineTo(-half * 0.54, strapTop + 2);
    q.lineTo(-half * 0.6, FERRULE_TOP);
    q.closePath();
    q.moveTo(half * 0.86, FERRULE_TOP);
    q.quadraticCurveTo(half * 0.8, strapTop + 6, half * 0.7, strapTop);
    q.lineTo(half * 0.54, strapTop + 2);
    q.lineTo(half * 0.6, FERRULE_TOP);
    q.closePath();
  }, sleeve.hi);
  // Brass buttons where the straps meet the bib.
  for (const side of [-1, 1]) {
    inked(c, (q) => q.arc(side * half * 0.73, FERRULE_TOP - 6, 4.2, 0, TAU), MIDNIGHT.brass, 3);
  }
  // Pocket with crumbs.
  const pocketY = FERRULE_TOP + 14;
  inked(c, (q) => q.roundRect(-half * 0.34, pocketY, half * 0.44, 18, 4), sleeve.hi, DETAIL_W);
  if (detail >= 3) {
    detailLine(c, (q) => {
      q.moveTo(-half * 0.34, pocketY + 6);
      q.lineTo(half * 0.1, pocketY + 6);
    }, 2.2, INK, 0.6);
  }
  const crumbs = p.crumbs ? 3 : 1;
  for (let i = 0; i < crumbs; i++) {
    facet(c, (q) => q.arc(-half * 0.26 + i * 6, pocketY + 2, 2.1, 0, TAU), WOOD_LO);
  }

  // Two worn creases.
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(-half * 0.8, bottom - 12);
      q.quadraticCurveTo(-half * 0.2, bottom - 18, half * 0.2, bottom - 12);
    }, 2.4, INK, 0.35);
  }

  if (!p.smear) {
    face(c, 'eraser', p, look, detail);
    accessories(c, 'eraser', look, body, detail, time);
  }

  armTo(c, 'eraser', hands.right, 1, body, detail, gloves);
}

/* ------------------------------------------------------------------ limbs, hands, feet */
function shoulderOf(kind, body) {
  return kind === 'eraser'
    ? { x: body.half * 0.94, y: ERASER_FACE + 26 }
    : { x: body.half * 0.9, y: PENCIL_FACE + 30 };
}

function handPoints(kind, p, lean, detail) {
  const rest = REST_HAND[kind];
  const scale = kind === 'eraser' ? 1 : 1;
  const toPoint = (clipX, clipY, side) => {
    const dx = (num(clipX, side * CLIP_REST.x) - side * CLIP_REST.x) * scale;
    const dy = num(clipY, CLIP_REST.y) - CLIP_REST.y;
    return { x: side * rest.x + dx + lean * 0.5, y: rest.y + dy };
  };
  let left = kind === 'eraser'
    ? { x: -rest.x + (num(p.handLx, -CLIP_REST.x) + CLIP_REST.x), y: rest.y + (num(p.handLy, CLIP_REST.y) - CLIP_REST.y) }
    : toPoint(p.handLx, p.handLy, -1);
  let right = kind === 'eraser'
    ? { x: rest.x + (num(p.handRx, CLIP_REST.x) - CLIP_REST.x), y: rest.y + (num(p.handRy, CLIP_REST.y) - CLIP_REST.y) }
    : toPoint(p.handRx, p.handRy, 1);
  // The old pose channels still work: armLift raises both gloves, tool reaches the front hand forward.
  const lift = clamp(num(p.armLift, 0), -1, 1);
  if (lift) {
    left = { x: left.x - 4 * lift, y: left.y - 34 * lift };
    right = { x: right.x + 4 * lift, y: right.y - 34 * lift };
  }
  const tool = clamp(num(p.tool, 0), 0, 1);
  if (tool) right = { x: right.x + 16 * tool, y: right.y + 10 * tool };
  return {
    left: { ...left, shape: p.handL || 'open' },
    right: { ...right, shape: p.handR || 'open' },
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

function legTo(c, hipX, hipY, foot, side, detail, style = 'classic', time = 0) {
  const bend = foot.y < -1 ? -12 * side : -3 * side;
  noodle(c, side * hipX, hipY, foot.x, foot.y - 13, bend, LIMB, 8);
  shoe(c, foot.x, foot.y, side, BOOT, detail, style, time);
}

function armTo(c, kind, hand, side, body, detail, style = 'white') {
  const shoulder = shoulderOf(kind, body);
  const sx = side * shoulder.x;
  const sy = shoulder.y;
  const dx = hand.x - sx;
  const dy = hand.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = side * clamp(18 - len * 0.08, 4, 20);
  noodle(c, sx, sy, hand.x, hand.y, bend, LIMB, 8);
  const angle = Math.atan2(dx, -dy) * 0.6;
  glove(c, hand.x, hand.y, angle, hand.shape, detail, kind === 'eraser' ? 0.8 : 0.88, style);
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
  c.globalAlpha = 0.26;
  c.fillStyle = '#FFF4C7';
  c.beginPath();
  c.moveTo(-half * 0.56, -126);
  c.lineTo(-half * 0.34, -129);
  c.lineTo(-half * 0.34, -62);
  c.lineTo(-half * 0.56, -58);
  c.closePath();
  c.fill();
  if (!reduce && time) {
    c.globalAlpha = 0.22;
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(0, -170, 2.2, 4.2, Math.sin(time * 7) * 0.08, 0, TAU);
    c.fill();
  }
  c.restore();
}

function rubberMaterialDetails(c, half, detail, rubs) {
  if (detail < 2) return;
  c.save();
  c.globalAlpha = 0.22 + Math.min(0.18, (rubs || 0) * 0.01);
  c.fillStyle = RUBBER_LO;
  c.beginPath();
  c.ellipse(half * 0.72, -104, 4.6, 2.2, -0.5, 0, TAU);
  c.fill();
  c.restore();
}

/* ------------------------------------------------------------------ poses and expressions */
// A pose may come from a clip (animation-clips.js) or from the older per-expression call site.
function poseOf(a = {}) {
  const expression = a.expression || 'idle';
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
    handL: a.handL || 'open',
    handR: a.handR || 'open',
    mouth: MOUTH_ALIAS[a.mouth] || MOUTH_FOR[expression] || 'smile',
    brow: a.brow || BROW_FOR[expression] || 'flat',
    blink: !!a.blink,
    eyes: a.eyes || (expression === 'hurt' ? 'x' : 'dot'),
    smear: !!a.smear,
    smearTips: !!a.smearTips,
    crumbs: !!a.crumbs,
    burst: a.burst || null,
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

// Three seeded boiling offsets, swapped eight times a second (spec §2.1). One unit at most.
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

/* ------------------------------------------------------------------ §5: trail, ghost and dance */
// The trail sits behind the character, in its own local space, so it leaves with it and never needs
// state: every puff's age is a function of the clock and its index.
export const TRAIL_STYLES = Object.freeze(['dust', 'notes', 'stars', 'planes', 'filmstrip']);

export function drawTrail(c, kind, look, time = 0, opts = {}) {
  const style = (look && look.trail) || 'dust';
  if (style === 'dust' && opts.quiet) return;     // dust is the free default: keep it out of stills
  const detail = opts.detail || 2;
  const puffs = 4;
  for (let i = 0; i < puffs; i++) {
    const age = ((time * 1.5 + i * 0.24) % 1);
    const x = -20 - i * 12 - age * 8;
    const y = -9 - (i % 2) * 7 - Math.sin(age * Math.PI) * 5;
    const size = 3.2 * (1 - age * 0.55);
    const alpha = (1 - age) * (style === 'dust' ? 0.28 : 0.7);
    c.save();
    c.globalAlpha *= alpha;
    if (style === 'notes') {
      noteGlyph(c, x, y, size * 1.6);
    } else if (style === 'stars') {
      starGlyph(c, x, y, size * 1.7);
    } else if (style === 'planes') {
      // A paper plane: two folded triangles.
      c.fillStyle = '#F2EFE6';
      c.strokeStyle = INK; c.lineWidth = Math.max(1.2, size * 0.35);
      c.beginPath();
      c.moveTo(x - size * 2, y + size);
      c.lineTo(x + size * 2.4, y - size * 0.4);
      c.lineTo(x + size * 0.2, y + size * 0.5);
      c.closePath();
      c.fill(); c.stroke();
      c.beginPath();
      c.moveTo(x + size * 2.4, y - size * 0.4);
      c.lineTo(x + size * 0.2, y + size * 0.5);
      c.lineTo(x + size * 0.6, y + size * 1.8);
      c.closePath();
      c.fillStyle = '#D8D2C4';
      c.fill();
    } else if (style === 'filmstrip') {
      c.fillStyle = '#2C3446';
      c.strokeStyle = '#E9B84A'; c.lineWidth = Math.max(1, size * 0.25);
      c.beginPath();
      c.roundRect(x - size * 2.2, y - size * 1.4, size * 4.4, size * 2.8, 1.6);
      c.fill(); c.stroke();
      c.fillStyle = 'rgba(246,235,210,.85)';
      for (let k = 0; k < 3; k++) c.fillRect(x - size * 1.7 + k * size * 1.3, y - size * 0.9, size * 0.5, size * 0.5);
    } else {
      facet(c, (q) => q.arc(x, y, size, 0, TAU), '#E7D6B4');
    }
    c.restore();
  }
}

function noteGlyph(c, x, y, r) {
  c.fillStyle = INK;
  c.beginPath(); c.ellipse(x, y + r * 0.6, r * 0.7, r * 0.52, -0.4, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1.2, r * 0.34);
  c.beginPath(); c.moveTo(x + r * 0.6, y + r * 0.5); c.lineTo(x + r * 0.6, y - r * 1.2); c.stroke();
  c.beginPath(); c.moveTo(x + r * 0.6, y - r * 1.2); c.quadraticCurveTo(x + r * 1.5, y - r, x + r * 1.4, y + r * 0.2); c.stroke();
}

function starGlyph(c, x, y, r) {
  c.fillStyle = '#E9B84A';
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.22);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fill(); c.stroke();
}

// The ghost that floats up on a death, with whatever §5 says it rides: a halo, a boat, a balloon or
// a very small Blot. `t` is seconds since the death, so the phone and the TV share one call.
export function drawGhostSprite(c, kind, look, t = 0, opts = {}) {
  const style = (look && look.ghost) || 'angel';
  const rise = Math.min(1, Math.max(0, t / 0.5));
  const sway = Math.sin(t * 6) * 3;
  c.save();
  c.translate(0, -rise * 46);
  c.globalAlpha *= 0.85;
  if (style === 'angel') {
    c.save();
    c.globalAlpha *= 0.9;
    for (const side of [-1, 1]) {
      c.fillStyle = '#F7F4EC';
      c.strokeStyle = INK; c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(side * 8, -60);
      c.quadraticCurveTo(side * 34, -84 + sway, side * 24, -46);
      c.quadraticCurveTo(side * 18, -54, side * 8, -60);
      c.closePath(); c.fill(); c.stroke();
    }
    c.strokeStyle = '#E9B84A'; c.lineWidth = 3.4;
    c.beginPath(); c.arc(0, -104, 9, 0, TAU); c.stroke();
    c.restore();
  } else if (style === 'boat') {
    // A paper boat under the ghost, riding the air.
    c.save();
    c.translate(0, 2 + Math.sin(t * 4) * 3);
    c.fillStyle = '#F7F4EC'; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.lineTo(13, 12); c.lineTo(-13, 12); c.closePath();
    c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -20); c.lineTo(15, -2); c.lineTo(-7, -2); c.closePath(); c.fill(); c.stroke();
    c.restore();
  } else if (style === 'balloon') {
    c.save();
    c.strokeStyle = INK; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, -96); c.quadraticCurveTo(6, -86, 0, -76); c.stroke();
    c.fillStyle = '#F18CA5'; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(0, -110, 13, 16, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();
  } else if (style === 'blot') {
    // A pocket-sized Blot, inked and pleased with itself.
    c.save();
    c.translate(0, 4 + Math.sin(t * 5) * 2);
    c.fillStyle = '#1B1410';
    c.beginPath();
    c.ellipse(0, 0, 22, 14, 0, 0, TAU);
    c.ellipse(-14, -8, 9, 8, 0, 0, TAU);
    c.ellipse(12, -10, 10, 8, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#FFFFFF';
    for (const dx of [-7, 6]) { c.beginPath(); c.arc(dx, -4, 2.6, 0, TAU); c.fill(); }
    c.restore();
  }
  drawCharacter(c, kind, look, { expression: 'happy', ghost: 0.7, armLift: 0.5, mouth: 'smile' }, {
    ...opts, time: t,
  });
  c.restore();
}

// §5 dance: five celebrations, each a pose you can hold for as long as you like. `t` is seconds, and
// every clip loops in its own time, so a still frame is always a real pose.
export const DANCE_STYLES = Object.freeze(['highfive', 'tap', 'conga', 'hattoss', 'bow']);

export function dancePose(style, t = 0) {
  const beat = Math.sin(t * 7);
  switch (style) {
    case 'tap': {
      const phase = t * 9;
      return {
        expression: 'cheer', mouth: 'grin', lean: Math.sin(phase * 0.5) * 0.1,
        footL: Math.max(0, Math.sin(phase)) * 6, footR: Math.max(0, Math.sin(phase + Math.PI)) * 6,
        armLift: 0.3 + 0.1 * beat, bodyY: -Math.abs(Math.sin(phase)) * 3, stepPhase: phase, walk: 0.2,
      };
    }
    case 'conga': {
      const phase = t * 5;
      return {
        expression: 'cheer', mouth: 'smile', lean: Math.sin(phase) * 0.16,
        handRx: 30 + Math.sin(phase) * 8, handRy: -40 + Math.cos(phase) * 6,
        handLx: -26, handLy: -8, bodyY: -Math.abs(Math.sin(phase * 2)) * 4,
        footL: Math.max(0, Math.sin(phase * 2)) * 5, footR: Math.max(0, -Math.sin(phase * 2)) * 5,
      };
    }
    case 'hattoss': {
      const phase = (t * 1.4) % 1;
      const up = phase < 0.45 ? phase / 0.45 : Math.max(0, 1 - (phase - 0.45) / 0.55);
      return {
        expression: 'cheer', mouth: 'o', armLift: 0.35 + up * 0.65, bodyY: -up * 8,
        lean: -up * 0.08, handRx: 26 + up * 6, handRy: -46 - up * 26,
      };
    }
    case 'bow': {
      const phase = (t * 0.8) % 1;
      const dip = phase < 0.5 ? phase / 0.5 : Math.max(0, 1 - (phase - 0.5) / 0.5);
      return {
        expression: 'happy', mouth: 'smile', lean: dip * 0.5 * 60, bodyY: dip * 6,
        handLx: -20, handLy: 10 - dip * 6, handRx: 20, handRy: 10 - dip * 6,
      };
    }
    default:
      // The high five: both hands up on the beat, a hop underneath.
      return {
        expression: 'cheer', mouth: 'grin', armLift: 0.55 + Math.max(0, beat) * 0.45,
        bodyY: -Math.max(0, beat) * 9, lean: -Math.max(0, beat) * 0.06,
        handLx: -24 - Math.max(0, beat) * 6, handLy: -42 - Math.max(0, beat) * 14,
        handRx: 24 + Math.max(0, beat) * 6, handRy: -42 - Math.max(0, beat) * 14,
      };
  }
}

export function drawCharacter(c, kind, look, a = {}, opts = {}) {
  const body = bodyOf(kind, look);
  const detail = opts.detail || detailFor(c, kind);
  const time = opts.time || 0;
  const reduce = !!(opts.reduceMotion || opts.reduce);
  const p = poseOf(a);

  c.save();
  // Contact shadow: one flat ellipse, never a blur.
  c.save();
  c.globalAlpha = 0.18;
  facet(c, (q) => q.ellipse(0, 0, body.half * 1.1 + 8, 5.5, 0, 0, TAU), INK);
  c.restore();

  if (opts.trail) drawTrail(c, kind, look, time, opts);

  const boil = reduce ? BOIL[0] : BOIL[Math.floor(time * 8) % BOIL.length];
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
    facet(c, (q) => q.arc(x, y, 2.4 + (i % 3), 0, TAU), kind === 'eraser' ? RUBBER_LO : WOOD_LO);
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

/* ------------------------------------------------------------------ the supporting cast (spec §3) */
// Sharp: a grumpy newsboy sharpener — a mint disc with a cap and a blade slot.
export function drawSharp(ctx, x, y, size, a = {}, opts = {}) {
  const s = size / 100;
  const time = opts.time || 0;
  const detail = opts.detail || 3;
  const reduce = !!(opts.reduceMotion || opts.reduce);
  ctx.save();
  ctx.translate(x, y + (reduce ? 0 : Math.sin(time * 1.4) * 1.4));
  ctx.scale(s, s);
  ctx.globalAlpha = 0.18;
  facet(ctx, (q) => q.ellipse(0, 2, 40, 6, 0, 0, TAU), INK);
  ctx.globalAlpha = 1;
  // Body: a fat mint disc with an ink rim.
  inked(ctx, (q) => q.arc(0, -46, 38, 0, TAU), '#4F9E8C');
  shadeRight(ctx, (q) => q.arc(0, -46, 38, 0, TAU), '#37776A', 12, -84, -8);
  // The blade slot and a brass screw.
  facet(ctx, (q) => q.roundRect(-16, -54, 30, 7, 3.5), '#243B36');
  facet(ctx, (q) => q.arc(20, -60, 5, 0, TAU), MIDNIGHT.brass);
  // Newsboy cap.
  inked(ctx, (q) => {
    q.moveTo(-28, -78);
    q.quadraticCurveTo(-24, -100, 0, -98);
    q.quadraticCurveTo(26, -96, 27, -76);
    q.closePath();
  }, '#5E3A63');
  facet(ctx, (q) => q.roundRect(-30, -80, 60, 7, 3.5), '#4A2C4F');
  // Grumpy face: flat eyes and a down mouth.
  for (const side of [-1, 1]) {
    facet(ctx, (q) => q.ellipse(side * 11, -56, 4, 6, 0, 0, TAU), INK);
    detailLine(ctx, (q) => {
      q.moveTo(side * 11 - 7, -66 + side * 2);
      q.lineTo(side * 11 + 7, -64 - side * 2);
    }, 3.4);
  }
  detailLine(ctx, (q) => {
    q.moveTo(-8, -34);
    q.quadraticCurveTo(0, -40, 8, -34);
  }, 3.2);
  ctx.restore();
}

// Dot: the usher who hands out the title card — a cream ticket roll with a cap and a torch.
export function drawDot(ctx, x, y, size, a = {}, opts = {}) {
  const s = size / 100;
  const time = opts.time || 0;
  const reduce = !!(opts.reduceMotion || opts.reduce);
  const hop = reduce ? 0 : Math.max(0, Math.sin(time * 3));
  ctx.save();
  ctx.translate(x, y - hop * size * 0.08);
  ctx.scale(s, s);
  ctx.globalAlpha = 0.18;
  facet(ctx, (q) => q.ellipse(0, 18, 34, 6, 0, 0, TAU), INK);
  ctx.globalAlpha = 1;
  // Torch beam: a flat mustard wedge, then the torch body.
  ctx.save();
  ctx.globalAlpha = 0.3;
  facet(ctx, (q) => {
    q.moveTo(-52, -54);
    q.lineTo(-96, -78);
    q.lineTo(-96, -34);
    q.closePath();
  }, MIDNIGHT.mustard);
  ctx.restore();
  inked(ctx, (q) => q.roundRect(-58, -58, 20, 12, 5), '#6E6878', 3);
  // Cream ticket body with a torn bottom edge.
  inked(ctx, (q) => {
    q.moveTo(-22, -62);
    q.quadraticCurveTo(-24, -84, 0, -84);
    q.quadraticCurveTo(24, -84, 22, -62);
    q.lineTo(20, 12);
    q.lineTo(12, 18);
    q.lineTo(2, 12);
    q.lineTo(-8, 18);
    q.lineTo(-16, 12);
    q.lineTo(-20, 4);
    q.closePath();
  }, MIDNIGHT.cream);
  // Usher cap.
  inked(ctx, (q) => q.roundRect(-18, -88, 36, 10, 4), '#2F7D72');
  facet(ctx, (q) => q.roundRect(-20, -82, 40, 6, 3), '#245F57');
  // Face.
  for (const side of [-1, 1]) {
    inked(ctx, (q) => q.ellipse(side * 8, -66, 5, 7, 0, 0, TAU), PAPER, 3);
    facet(ctx, (q) => q.ellipse(side * 8, -65, 2.4, 4, 0, 0, TAU), INK);
  }
  detailLine(ctx, (q) => {
    q.moveTo(-5, -52);
    q.quadraticCurveTo(0, -47, 5, -52);
  }, 2.8);
  ctx.restore();
}
