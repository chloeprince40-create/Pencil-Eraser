/* Pencil & Eraser — the cast (Midnight Reel build spec §3)
 *
 * Flat printed stationery: every shape is one flat fill with a tidy ink outline 5 units wide, one
 * soft shadow shape on its right, one small highlight on its upper left. Limbs are cream noodles in
 * a thin ink rim, ending in a traced glove (a palm, three fingers, a thumb and a cuff) or a bean
 * boot on a flat sole. Tilly is a straight hex pencil with a sharpened cone, a slim lead, a ferrule
 * and a pink eraser at the base; Mo is a rounded block eraser in a blue paper sleeve with a label.
 * Eyes are soft dark ink ovals with one round catchlight each (and a small echo at full detail). Nothing here uses a gradient,
 * a blur or a random number: the boiling line is three fixed offsets swapped eight times a second
 * off the passed-in clock.
 *
 * The public API is unchanged: drawCharacter / drawPortrait paint a role at the origin (feet on y=0,
 * up the negative y axis) with CHAR_SCALE = 140 local units to a tile. The palette and primitives
 * live in character-kit.js, the wardrobe in character-wardrobe.js and character-outfits.js, and the
 * trail, dances and supporting cast in character-extras.js; everything is re-exported here.
 */
import {
  PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES,
  TOOL_ANCHORS, MIDNIGHT,
} from './theme.js';
import {
  TAU, INK, PAPER, OUTLINE, DETAIL_W, LIMB, BOOT, WOOD, WOOD_LO, GRAPHITE, GRAPHITE_HI,
  FERRULE, FERRULE_LO, RUBBER, RUBBER_LO, PENCIL_ERASER, PENCIL_ERASER_LO,
  HOSE, TEAL, TEAL_LO, ROSE, ROSE_LO, COPY_CREAM, COPY_CREAM_LO,
  SHEET_WOOD, SHEET_WOOD_LO, SHEET_LEAD,
  clamp, num, inked, strokePath, facet, detailLine, highlight, noodle,
} from './character-kit.js';
import { sticker, topper, faceExtras } from './character-wardrobe.js';
import { glove, shoe, starPupil, shades, monocle } from './character-outfits.js';
import { drawTrail, drawGhostSprite } from './character-extras.js';

export { PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES } from './theme.js';
export { INK, PAPER, PAPER_HI, OUTLINE, INK_COLOUR } from './character-kit.js';
export { GLOVE_STYLES, SHOE_STYLES } from './character-outfits.js';
export { TRAIL_STYLES, DANCE_STYLES, drawTrail, drawGhostSprite, dancePose, drawSharp, drawDot } from './character-extras.js';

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
  school: { label: 'Block', half: 46, width: 46, crown: -114, bottom: -27, decal: -28, hip: 20, foot: 22 },
  vinyl: { label: 'Snowslab', half: 48, width: 48, crown: -112, bottom: -27, decal: -24, hip: 21, foot: 22 },
  kneaded: { label: 'Dough', half: 50, width: 50, crown: -110, bottom: -27, decal: -26, hip: 22, foot: 23 },
  charcoal: { label: 'Night', half: 42, width: 42, crown: -114, bottom: -27, decal: -26, hip: 19, foot: 21 },
  chalk: { label: 'Board', half: 52, width: 52, crown: -110, bottom: -27, decal: -30, hip: 23, foot: 24 },
  ink: { label: 'Duo', half: 47, width: 47, crown: -112, bottom: -27, decal: -26, hip: 21, foot: 22 },
};

export const BODIES = Object.freeze({
  pencil: Object.freeze(PENCIL_BODIES),
  eraser: Object.freeze(ERASER_BODIES),
});

const PENCIL_FACE = FACE_Y.pencil;
const ERASER_FACE = FACE_Y.eraser;
const PENCIL_BOTTOM = -36;   // pink eraser cap runs -44 to -36 at the base of the pencil
const FERRULE_BOTTOM = -44;
const FERRULE_TOP = -54;
const MO_BAND_TOP = -48;     // Mo's blue band wraps the lower part of the block, clear of his smile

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

/* ------------------------------------------------------------------ ink eyes, brows, mouths */
// Flat printed eyes: one soft dark ink oval per eye and one small round highlight. No sclera.
function eye(c, x, y, lookX, lookY, mode, detail, side) {
  if (mode === 'closed' || mode === 'happy') {
    detailLine(c, (q) => {
      q.moveTo(x - 6.4, y - 0.6);
      q.quadraticCurveTo(x, y + 4.2, x + 6.4, y - 0.6);
    }, 3.4);
    return;
  }
  if (mode === 'squeeze') {
    // '> <': two darts pointing in at each other, the sheet's happy-squeeze.
    const dir = x < 0 ? 1 : -1;
    detailLine(c, (q) => {
      q.moveTo(x - dir * 5.4, y - 6.4);
      q.lineTo(x + dir * 4.2, y);
      q.lineTo(x - dir * 5.4, y + 6.4);
    }, 3.6);
    return;
  }
  if (mode === 'squint') {
    detailLine(c, (q) => {
      q.moveTo(x - 6.0, y + 2.4);
      q.quadraticCurveTo(x, y - 5.4, x + 6.0, y + 2.4);
    }, 3.6);
    return;
  }
  if (mode === 'x') {
    detailLine(c, (q) => {
      q.moveTo(x - 5.6, y - 6.4);
      q.lineTo(x + 5.6, y + 6.4);
      q.moveTo(x + 5.6, y - 6.4);
      q.lineTo(x - 5.6, y + 6.4);
    }, 3.4);
    return;
  }
  const tall = detail >= 2 ? 1 : 0.84;
  const ox = clamp(lookX, -1, 1) * 1.8;
  const oy = clamp(lookY, -1, 1) * 2.2;
  // A flat ink oval, a shade taller than wide: the eye the sheet asks for, with a soft lid over it.
  facet(c, (q) => q.ellipse(x + ox, y + oy, 6.2, 8.6 * tall, 0, 0, TAU), INK);
  if (mode === 'star') {
    starPupil(c, x + ox, y + oy, 3.4);
    return;
  }
  // One big catchlight and, on the full-detail face, a small echo below it.
  facet(c, (q) => q.arc(x + ox - 2.0, y + oy - 3.0, detail >= 2 ? 2.1 : 1.6, 0, TAU), PAPER);
  if (detail >= 2) facet(c, (q) => q.arc(x + ox + 2.0, y + oy + 3.4, 1.1, 0, TAU), PAPER);

}

const BROW_ANGLE = { flat: 0, up: -0.16, down: 0.22, worried: -0.3, angry: 0.4 };

// Brows are short ink ticks, clear of the eye: they carry the expression at a glance.
function brow(c, x, y, mode, side, detail) {
  if (detail < 2) return;
  const tilt = BROW_ANGLE[mode] ?? 0;
  c.save();
  c.translate(x, y);
  c.rotate(side * tilt);
  detailLine(c, (q) => {
    q.moveTo(-5, 0);
    q.quadraticCurveTo(0, -2.6, 5, 0);
  }, 3.2);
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
    // A small open smile in dark ink: friendly, with one rose tongue and no pink blob.
    facet(c, (q) => {
      q.moveTo(-8.6, -1.4);
      q.quadraticCurveTo(0, 1.2, 8.6, -1.4);
      q.quadraticCurveTo(6.4, 9.6, 0, 9.6);
      q.quadraticCurveTo(-6.4, 9.6, -8.6, -1.4);
      q.closePath();
    }, INK);
    if (detail >= 2) {
      facet(c, (q) => q.ellipse(0, 7.0, 4.4, 2.6, 0, 0, Math.PI), '#E58C8A');
    }
    return;
  }
  if (mode === 'o') {
    facet(c, (q) => q.ellipse(0, 2, 4.4, 5.4, 0, 0, TAU), INK);
    return;
  }
  if (mode === 'grit') {
    inked(c, (q) => q.roundRect(-8.6, -2.6, 17.2, 7.6, 3.5), '#FFF3DC', DETAIL_W);
    if (detail >= 2) {
      detailLine(c, (q) => {
        q.moveTo(-2.8, -2);
        q.lineTo(-2.8, 4.4);
        q.moveTo(2.8, -2);
        q.lineTo(2.8, 4.4);
      }, 2, INK, 0.65);
    }
    return;
  }
  if (mode === 'wobble') {
    detailLine(c, (q) => {
      q.moveTo(-9, 1);
      q.quadraticCurveTo(-5.5, -2.6, -2, 1);
      q.quadraticCurveTo(1.8, 4.6, 5.4, 1);
      q.quadraticCurveTo(8, -1.6, 9.6, 0);
    }, 3.2);
    return;
  }
  if (mode === 'sly') {
    detailLine(c, (q) => {
      q.moveTo(-8.4, 2);
      q.quadraticCurveTo(0, 7.6, 9.6, -1.6);
    }, 3.2);
    return;
  }
  if (mode === 'squeeze') {
    // '> <': two darts pointing in at each other, the sheet's happy-squeeze.
    const dir = x < 0 ? 1 : -1;
    detailLine(c, (q) => {
      q.moveTo(x - dir * 5.4, y - 6.4);
      q.lineTo(x + dir * 4.2, y);
      q.lineTo(x - dir * 5.4, y + 6.4);
    }, 3.6);
    return;
  }
  if (mode === 'squint') {
    detailLine(c, (q) => {
      q.moveTo(x - 6.0, y + 2.4);
      q.quadraticCurveTo(x, y - 5.4, x + 6.0, y + 2.4);
    }, 3.6);
    return;
  }
  if (mode === 'x') {
    detailLine(c, (q) => {
      q.moveTo(-5.4, -2.6);
      q.lineTo(5.4, 4.4);
      q.moveTo(5.4, -2.6);
      q.lineTo(-5.4, 4.4);
    }, 3.2);
    return;
  }
  // The resting smile: one generous curve with rounded corners.
  detailLine(c, (q) => {
    q.moveTo(-8.2, -1.0);
    q.quadraticCurveTo(0, 7.6, 8.2, -1.0);
  }, 3.6);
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
  // The sheet has no brows: they only appear when a pose asks for one.
  if (p.brow && p.brow !== 'flat' && p.brow !== 'none') {
    brow(c, -gap, y - 17.5, p.brow, -1, detail);
    brow(c, gap, y - 17.5, p.brow, 1, detail);
  }
  mouth(c, 0, y + 17, p.mouth || 'smile', detail);
  // Two flat rose cheeks: the only other colour on the face.
  if (detail >= 2) {
    c.save();
    c.globalAlpha *= 0.45;
    for (const side of [-1, 1]) facet(c, (q) => q.ellipse(side * (gap + 9.5), y + 9.5, 4.6, 2.8, 0, 0, TAU), ROSE);
    c.restore();
  }
  faceExtras(c, { x: 0, y }, look && look.face, detail);
}

/* ------------------------------------------------------------------ the two leads */
// Tilly: a straight hex barrel, a clean wood cone with a straight graphite tip, a small ferrule
// and a tidy pink eraser at the base.
function drawTilly(c, look, body, p, detail, time, opts) {
  const finish = PENCIL_FINISH[(look && look.finish) || 'honey'] || PENCIL_FINISH.honey;
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const half = body.half;
  const top = body.top;          // where the yellow body ends and the sharpened wood begins
  const wood = body.wood;
  const crown = body.crown;      // the tip of the lead
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const bottom = PENCIL_BOTTOM;
  const shoulderW = half * 1.02;
  const footW = half * 0.9;
  const hands = handPoints('pencil', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.7, 16);

  armTo(c, 'pencil', hands.left, -1, body, detail, gloves);
  legTo(c, hip, bottom, feetPose.left, -1, detail, shoes, time, TEAL, 1.26);
  legTo(c, hip, bottom, feetPose.right, 1, detail, shoes, time, TEAL, 1.26);

  // The barrel: a slab that is widest at the shoulder, tapering gently to the foot, exactly as the
  // sheet draws it. One ink silhouette, three vertical planes inside it.
  const slab = (q) => {
    q.moveTo(-shoulderW, top);
    q.lineTo(-footW, bottom + 8);
    q.quadraticCurveTo(-footW, bottom, -footW + 8, bottom);
    q.lineTo(footW - 8, bottom);
    q.quadraticCurveTo(footW, bottom, footW, bottom + 8);
    q.lineTo(shoulderW, top);
    q.closePath();
  };
  inked(c, slab, finish.mid);
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  // Left highlight, right shade: two flat planes, so the barrel reads as a cylinder without a gradient.
  facet(c, (q) => {
    q.moveTo(-shoulderW - 6, top - 4);
    q.lineTo(-footW - 6, bottom + 4);
    q.lineTo(-footW * 0.52, bottom + 4);
    q.lineTo(-shoulderW * 0.62, top - 4);
    q.closePath();
  }, finish.hi);
  facet(c, (q) => {
    q.moveTo(shoulderW * 0.58, top - 4);
    q.lineTo(footW * 0.56, bottom + 4);
    q.lineTo(footW + 6, bottom + 4);
    q.lineTo(shoulderW + 6, top - 4);
    q.closePath();
  }, finish.lo);
  // The teal sash: thick, running from high on the left down to the right, like the sheet's figure.
  const sash = (x0, y0, x1, y1, h) => blobPath(c, x0, y0, x1, y1, h);
  facet(c, (q) => sash(-shoulderW - 8, -84, shoulderW + 8, -62, -17), TEAL);
  facet(c, (q) => sash(-shoulderW - 8, -84 - 3.4, shoulderW + 8, -62 - 3.4, -3.4), TEAL_LO);
  c.restore();
  // The sash's ink edges, clipped to the barrel so no line can stray onto the background.
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  strokePath(c, (q) => {
    q.moveTo(-shoulderW - 10, -84);
    q.lineTo(shoulderW + 10, -62);
    q.moveTo(-shoulderW - 10, -84 - 3.4);
    q.lineTo(shoulderW + 10, -62 - 3.4);
  }, OUTLINE * 0.5);
  c.restore();
  highlight(c, -shoulderW * 0.7, top + 18, Math.max(4, half * 0.09), 24, 0.2);
  pencilMaterialDetails(c, half, detail, time, !!(opts.reduceMotion || opts.reduce));

  // The sharpened end: a wood collar whose lower edge is a peel of four broad scallops, then the long
  // graphite cone the sheet draws — a good quarter of the exposed tip, not a knob.
  const collarW = shoulderW * 0.99;
  const woodTop = crown + (top - crown) * 0.30;   // where the wood stops and the lead begins
  const tipW = Math.max(9.0, half * 0.40);
  const scallops = 4;
  const span = (collarW * 2) / scallops;
  const hem = (q) => {
    for (let i = 0; i < scallops; i++) {
      const x0 = -collarW + span * i;
      q.moveTo(x0, top + 1);
      q.quadraticCurveTo(x0 + span * 0.5, top - 9.0, x0 + span, top + 1);
    }
  };
  const collarSide = (q) => {
    q.moveTo(-collarW, top + 1);
    q.lineTo(-collarW * 0.30, woodTop);
    q.lineTo(-tipW, woodTop - 3);
    q.lineTo(-1.2, crown + 3.2);
    q.quadraticCurveTo(0, crown - 0.8, 1.2, crown + 3.2);
    q.lineTo(tipW, woodTop - 3);
    q.lineTo(collarW * 0.30, woodTop);
    q.lineTo(collarW, top + 1);
  };
  facet(c, (q) => {
    collarSide(q);
    q.closePath();
  }, SHEET_WOOD);
  c.save();
  c.beginPath();
  collarSide(c);
  c.lineTo(collarW, top + 12);
  c.lineTo(-collarW, top + 12);
  c.closePath();
  c.clip();
  facet(c, (q) => {
    q.moveTo(collarW + 6, top + 2);
    q.lineTo(collarW * 0.28, woodTop);
    q.lineTo(tipW * 1.2, woodTop);
    q.lineTo(collarW * 0.3, top + 2);
    q.closePath();
  }, SHEET_WOOD_LO);
  facet(c, (q) => {
    q.moveTo(-collarW - 6, top + 2);
    q.lineTo(-collarW * 0.28, woodTop);
    q.lineTo(-tipW * 0.8, woodTop);
    q.lineTo(-collarW * 0.52, top + 2);
    q.closePath();
  }, '#F9EDD6');
  c.restore();
  // The silhouette in the character ink, then the scallop hem in a finer line: a peeled edge, not a ruff.
  strokePath(c, collarSide, OUTLINE);
  strokePath(c, hem, DETAIL_W * 0.85);
  // The lead: a slim dark cone with one lighter facet down its left side.
  const lead = (q) => {
    q.moveTo(-tipW, woodTop + 1.0);
    q.lineTo(-4.2, crown + 5.2);
    q.quadraticCurveTo(-2.2, crown - 0.4, 0, crown - 0.4);
    q.quadraticCurveTo(2.2, crown - 0.4, 4.2, crown + 5.2);
    q.lineTo(tipW, woodTop + 1.0);
    q.closePath();
  };
  inked(c, lead, SHEET_LEAD, OUTLINE * 0.62);
  if (detail >= 2) {
    c.save();
    c.beginPath();
    lead(c);
    c.clip();
    facet(c, (q) => {
      q.moveTo(-tipW, woodTop);
      q.lineTo(-1.4, crown + 3);
      q.lineTo(-0.2, crown + 3);
      q.lineTo(-tipW * 0.28, woodTop);
      q.closePath();
    }, '#57514E');
    c.restore();
  }

  if (!p.smear) {
    face(c, 'pencil', p, look, detail);
    accessories(c, 'pencil', look, body, detail, time);
  }
  armTo(c, 'pencil', hands.right, 1, body, detail, gloves);
}

// A thick band from (x0,y0) to (x1,y1) with its lower edge `h` below it: the sash and Mo's band.
function blobPath(c, x0, y0, x1, y1, h) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineTo(x1, y1 - h);
  c.lineTo(x0, y0 - h);
  c.closePath();
}

// Mo: the sheet's eraser — a loaf of copy paper, a rose cap that folds up into two pointed ears, a
// thick teal band round the middle, dark hose arms and short hose legs in rose sneakers.
function drawMo(c, look, body, p, detail, time, opts) {
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  // The sleeve is the eraser's colour: the band round his middle takes it, the body stays paper.
  const sleeve = ERASER_SLEEVE[(look && look.sleeve) || 'pearl'] || ERASER_SLEEVE.pearl;
  const half = body.half;
  const crown = body.crown;
  const bottom = body.bottom;
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const hands = handPoints('eraser', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.35, 14);
  const capBottom = -84;
  const bandTop = -52;
  const bandH = 17;

  armTo(c, 'eraser', hands.left, -1, body, detail, gloves);
  legTo(c, hip, bottom, feetPose.left, -1, detail, shoes, time, ROSE, 1.06);
  legTo(c, hip, bottom, feetPose.right, 1, detail, shoes, time, ROSE, 1.06);

  // The loaf: one rounded cream block.
  const slab = (q) => q.roundRect(-half, crown + 12, half * 2, bottom - crown - 12, 18);
  inked(c, slab, COPY_CREAM, OUTLINE * 0.9);
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  facet(c, (q) => q.rect(-half - 4, capBottom - 2, half * 2 + 8, 4), ROSE_LO);
  facet(c, (q) => q.rect(-half - 4, bandTop, half * 2 + 8, bandH), sleeve.mid);
  facet(c, (q) => q.rect(-half - 4, bandTop, half * 2 + 8, 4.2), sleeve.hi);
  facet(c, (q) => q.rect(-half - 4, bandTop + bandH - 4.5, half * 2 + 8, 4.5), sleeve.lo);
  facet(c, (q) => q.rect(half * 0.78, crown, half * 0.4, bottom - crown + 6), 'rgba(0,0,0,0.05)');
  c.restore();

  // The cap: a folded paper shape that sits over the block's top corner and rises into two points,
  // exactly the sheet's silhouette. Cream inside each point, rose outside.
  // The cap: the top edge of a folded paper cap, dipping gently in the middle and rising into one
  // soft point at each outer corner — the sheet's silhouette, not a pair of horns.
  const capShape = (q) => {
    q.moveTo(-half * 1.0, capBottom);
    q.lineTo(-half * 1.0, crown + 20);
    q.quadraticCurveTo(-half * 1.0, crown + 8, -half * 0.92, crown + 2);
    q.quadraticCurveTo(-half * 0.86, crown - 3, -half * 0.78, crown + 2);
    q.quadraticCurveTo(-half * 0.66, crown + 9, -half * 0.40, crown + 6);
    q.quadraticCurveTo(-half * 0.16, crown + 3, 0, crown + 3);
    q.quadraticCurveTo(half * 0.16, crown + 3, half * 0.40, crown + 6);
    q.quadraticCurveTo(half * 0.66, crown + 9, half * 0.78, crown + 2);
    q.quadraticCurveTo(half * 0.86, crown - 3, half * 0.92, crown + 2);
    q.quadraticCurveTo(half * 1.0, crown + 8, half * 1.0, crown + 20);
    q.lineTo(half * 1.0, capBottom);
    q.closePath();
  };
  inked(c, capShape, ROSE, OUTLINE * 0.9);
  if (detail >= 2) {
    // The two folded points read as paper because their inner faces are the body's cream.
    for (const side of [-1, 1]) {
      facet(c, (q) => {
        q.moveTo(side * half * 0.74, crown + 3);
        q.quadraticCurveTo(side * half * 0.84, crown - 1, side * half * 0.92, crown + 3);
        q.quadraticCurveTo(side * half * 0.99, crown + 9, side * half * 0.98, crown + 22);
        q.quadraticCurveTo(side * half * 0.84, crown + 14, side * half * 0.74, crown + 3);
        q.closePath();
      }, COPY_CREAM);
    }
    highlight(c, -half * 0.52, crown + 24, Math.max(6, half * 0.12), 20, 0.26);
  }

  // Two clean edges: the cap's hem and the band's top and bottom.
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  strokePath(c, (q) => {
    q.moveTo(-half - 4, capBottom);
    q.lineTo(half + 4, capBottom);
    q.moveTo(-half - 4, bandTop);
    q.lineTo(half + 4, bandTop);
    q.moveTo(-half - 4, bandTop + bandH);
    q.lineTo(half + 4, bandTop + bandH);
  }, OUTLINE * 0.6);
  c.restore();
  rubberMaterialDetails(c, half, detail, opts.rubs);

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

function legTo(c, hipX, hipY, foot, side, detail, style = 'classic', time = 0, colour = TEAL, scale = 1) {
  // The sheet's legs are thin dark hose, not boots: a 9-unit tube with a chunky shoe on the end.
  const bend = foot.y < -1 ? -10 * side : -3 * side;
  noodle(c, side * hipX, hipY, foot.x, foot.y - 12, bend, HOSE, 9, OUTLINE * 0.5);
  shoe(c, foot.x, foot.y, side, colour, detail, style, time, scale);
}

function armTo(c, kind, hand, side, body, detail, style = 'white') {
  const shoulder = shoulderOf(kind, body);
  const sx = side * shoulder.x;
  const sy = shoulder.y;
  const dx = hand.x - sx;
  const dy = hand.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = side * clamp(12 - len * 0.06, 3, 12);
  noodle(c, sx, sy, hand.x, hand.y, bend, HOSE, 8, OUTLINE * 0.5);
  // The glove follows the arm, but only a little: fingers stay up unless the pose asks otherwise.
  const angle = clamp(Math.atan2(dx, -dy) * 0.3, -0.45, 0.45);
  glove(c, hand.x, hand.y, angle, hand.shape, detail, kind === 'eraser' ? 0.88 : 0.94, style);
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
  c.globalAlpha = reduce ? 0.14 : 0.14 + Math.sin(time * 2.2) * 0.03;
  c.fillStyle = '#FFF4C7';
  c.beginPath();
  c.roundRect(-half * 0.52, -124, Math.max(3.2, half * 0.16), 40, 2.4);
  c.fill();
  c.restore();
}

function rubberMaterialDetails(c, half, detail, rubs) {
  if (detail < 2) return;
  c.save();
  c.globalAlpha = 0.22 + Math.min(0.18, (rubs || 0) * 0.01);
  c.fillStyle = RUBBER_LO;
  c.beginPath();
  c.ellipse(half * 0.68, -94, 5.2, 2.4, -0.5, 0, TAU);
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
