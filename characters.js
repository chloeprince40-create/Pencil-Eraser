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
  school: { label: 'Block', half: 46, width: 46, crown: -112, bottom: -26, decal: -28, hip: 20, foot: 22 },
  vinyl: { label: 'Snowslab', half: 48, width: 48, crown: -110, bottom: -26, decal: -24, hip: 21, foot: 22 },
  kneaded: { label: 'Dough', half: 50, width: 50, crown: -108, bottom: -26, decal: -26, hip: 22, foot: 23 },
  charcoal: { label: 'Night', half: 42, width: 42, crown: -112, bottom: -26, decal: -26, hip: 19, foot: 21 },
  chalk: { label: 'Board', half: 52, width: 52, crown: -108, bottom: -26, decal: -30, hip: 23, foot: 24 },
  ink: { label: 'Duo', half: 47, width: 47, crown: -110, bottom: -26, decal: -26, hip: 21, foot: 22 },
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
const MO_BAND_TOP = -52;     // Mo's blue band wraps the lower part of the block, clear of his smile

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
  // Slightly larger than the first pass so the face stays cute and readable at phone size.
  facet(c, (q) => q.ellipse(x + ox, y + oy, 6.9, 9.4 * tall, 0, 0, TAU), INK);
  if (mode === 'star') {
    starPupil(c, x + ox, y + oy, 3.8);
    return;
  }
  // One big catchlight and, on the full-detail face, a small echo below it.
  facet(c, (q) => q.arc(x + ox - 2.2, y + oy - 3.4, detail >= 2 ? 2.5 : 1.8, 0, TAU), PAPER);
  if (detail >= 2) facet(c, (q) => q.arc(x + ox + 2.3, y + oy + 3.8, 1.25, 0, TAU), PAPER);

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
    q.moveTo(-9.4, -1.6);
    q.quadraticCurveTo(0, 9.0, 9.4, -1.6);
  }, 3.9);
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
  idle: 'smile', happy: 'up', cheer: 'up', curious: 'up', eager: 'up', focus: 'down',
  confused: 'worried', startled: 'up', frustrated: 'angry', hurt: 'worried',
};

function face(c, kind, p, look, detail) {
  const y = kind === 'eraser' ? ERASER_FACE : PENCIL_FACE;
  const gap = kind === 'eraser' ? 14.5 : 12.2;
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
  brow(c, -gap, y - 19.0, p.brow || 'flat', -1, detail);
  brow(c, gap, y - 19.0, p.brow || 'flat', 1, detail);
  mouth(c, 0, y + 17.5, p.mouth || 'smile', detail);
  // Two flat rose cheeks: the only other colour on the face, a touch wider than before.
  if (detail >= 2) {
    c.save();
    c.globalAlpha *= 0.5;
    for (const side of [-1, 1]) facet(c, (q) => q.ellipse(side * (gap + 7.4), y + 10.5, 4.0, 2.5, 0, 0, TAU), MIDNIGHT.rose);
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
  const model = (look && look.model) || 'hb';
  const half = body.half;
  const top = body.top;
  const wood = body.wood;
  const crown = body.crown;
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const tipW = Math.max(5, half * 0.3);
  const barrelH = FERRULE_TOP - top;
  const hands = handPoints('pencil', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.15, 16);

  // Back arm, then legs, then the body: the spec's draw order.
  armTo(c, 'pencil', hands.left, -1, body, detail, gloves);
  legTo(c, hip, PENCIL_BOTTOM, feetPose.left, -1, detail, shoes, time);
  legTo(c, hip, PENCIL_BOTTOM, feetPose.right, 1, detail, shoes, time);

  // The sharpened end: a tapered wood cone with a real point of lead on top. The lead is a long
  // slim cone, not a cap: that is the one shape that says "pencil" at a glance.
  const leadLen = clamp((top - crown) * 0.36, 11, 17);
  const woodY = crown + leadLen;                      // where the wood ends and the lead starts
  const tipLen = leadLen;
  const leadW = Math.max(4.4, half * 0.2);
  const leadTop = crown + 2.4;
  inked(c, (q) => {
    q.moveTo(-half, top);
    q.lineTo(-leadW * 1.15, woodY + 0.6);
    q.quadraticCurveTo(0, woodY - 1.4, leadW * 1.15, woodY + 0.6);
    q.lineTo(half, top);
    q.closePath();
  }, WOOD);
  // The lit left plane of the cone, then the shadowed right plane.
  facet(c, (q) => {
    q.moveTo(-half * 0.94, top + 0.6);
    q.lineTo(-leadW * 1.1, woodY - 0.2);
    q.lineTo(-leadW * 0.06, woodY - 0.2);
    q.lineTo(-half * 0.1, top + 0.6);
    q.closePath();
  }, '#F5D6B4');
  facet(c, (q) => {
    q.moveTo(half * 0.1, top + 0.6);
    q.lineTo(leadW * 0.06, woodY - 0.2);
    q.lineTo(leadW * 1.1, woodY - 0.2);
    q.lineTo(half * 0.94, top + 0.6);
    q.closePath();
  }, WOOD_LO);
  // The sharpened rim where the lacquer stops.
  detailLine(c, (q) => {
    q.moveTo(-half + 1.2, top + 2.0);
    q.quadraticCurveTo(0, top - 1.8, half - 1.2, top + 2.0);
  }, 2.2, WOOD_LO, 0.9);
  if (p.smearTips) {
    for (let i = 1; i <= 2; i++) {
      c.save();
      c.globalAlpha *= 0.22;
      facet(c, (q) => {
        q.moveTo(-4, woodY);
        q.quadraticCurveTo(i * 10, woodY - 12, i * 15, crown + i * 4);
        q.quadraticCurveTo(4, woodY - 4, 4, woodY);
      }, GRAPHITE);
      c.restore();
    }
  }
  // The lead: a slim triangle with a rounded point, so it stays readable when the sprite is 40px tall.
  inked(c, (q) => {
    q.moveTo(-leadW, woodY + 0.4);
    q.lineTo(-0.9, leadTop + 1.0);
    q.quadraticCurveTo(0, leadTop - 1.8, 0.9, leadTop + 1.0);
    q.lineTo(leadW, woodY + 0.4);
    q.closePath();
  }, GRAPHITE);
  if (detail >= 2) {
    facet(c, (q) => {
      q.moveTo(-leadW * 0.82, woodY);
      q.lineTo(-0.7, leadTop + 2.0);
      q.lineTo(-0.1, leadTop + 2.0);
      q.lineTo(-leadW * 0.2, woodY);
      q.closePath();
    }, GRAPHITE_HI);
  }

  // The straight hex barrel: one clean yellow block with a right shadow facet.
  const barrel = (q) => q.roundRect(-half, top, half * 2, barrelH, 4);
  inked(c, barrel, finish.mid);
  c.save();
  c.beginPath();
  barrel(c);
  c.clip();
  facet(c, (q) => q.rect(half * 0.34, top - 2, half * 0.76, barrelH + 4), finish.lo);
  facet(c, (q) => q.rect(-half, top - 2, half * 0.3, barrelH + 4), 'rgba(255,255,255,0.2)');
  c.restore();
  highlight(c, -half * 0.66, top + 12, Math.max(4, half * 0.14), barrelH - 26, 0.5);
  if (detail >= 2) {
    // One soft corner where the lit face turns away: the hex is read from the shading, not from rules.
    detailLine(c, (q) => {
      q.moveTo(-half * 0.42, top + 6);
      q.lineTo(-half * 0.42, FERRULE_TOP - 6);
    }, 2.0, INK, 0.22);
  }
  pencilMaterialDetails(c, half, detail, time, !!(opts.reduceMotion || opts.reduce));
  pencilModelDetails(c, model, half, top, crown, detail);

  if (model === 'carpenter') {
    // Flat carpenter pencils have no ferrule or eraser: the lacquered body runs to a tidy end cap,
    // with a shaved wood tip where the lead would be.
    inked(c, (q) => q.roundRect(-half, FERRULE_TOP - 2, half * 2, PENCIL_BOTTOM - FERRULE_TOP + 3, [0, 0, 7, 7]), finish.mid);
    facet(c, (q) => q.roundRect(half * 0.4, FERRULE_TOP - 1, half * 0.7, PENCIL_BOTTOM - FERRULE_TOP + 1, [0, 0, 5, 5]), finish.lo);
    facet(c, (q) => q.roundRect(-half + 4, PENCIL_BOTTOM - 7, half * 2 - 8, 5.0, 2.4), WOOD);
    if (detail >= 2) highlight(c, -half * 0.62, FERRULE_TOP + 2, Math.max(2.4, half * 0.16), 8, 0.4);
  } else {
    // A small silver ferrule, then a clean pink eraser cap at the base.
    inked(c, (q) => q.roundRect(-half * 0.94, FERRULE_TOP, half * 1.88, FERRULE_BOTTOM - FERRULE_TOP, 3), FERRULE);
    facet(c, (q) => q.rect(half * 0.4, FERRULE_TOP + 1.5, half * 0.5, FERRULE_BOTTOM - FERRULE_TOP - 3), FERRULE_LO);
    if (detail >= 2) {
      detailLine(c, (q) => {
        q.moveTo(-half * 0.88, FERRULE_TOP + 3);
        q.lineTo(half * 0.88, FERRULE_TOP + 3);
        q.moveTo(-half * 0.88, FERRULE_BOTTOM - 3);
        q.lineTo(half * 0.88, FERRULE_BOTTOM - 3);
      }, 1.8, INK, 0.5);
    }
    inked(c, (q) => q.roundRect(-half * 0.9, FERRULE_BOTTOM, half * 1.8, PENCIL_BOTTOM - FERRULE_BOTTOM + 1, 4), PENCIL_ERASER);
    facet(c, (q) => q.roundRect(half * 0.3, FERRULE_BOTTOM + 1.2, half * 0.52, PENCIL_BOTTOM - FERRULE_BOTTOM - 2.2, 2), PENCIL_ERASER_LO);
    if (detail >= 2) highlight(c, -half * 0.62, FERRULE_BOTTOM + 1.6, Math.max(2.4, half * 0.16), PENCIL_BOTTOM - FERRULE_BOTTOM - 3, 0.45);
  }

  if (!p.smear) {
    face(c, 'pencil', p, look, detail);
    accessories(c, 'pencil', look, body, detail, time);
  }

  // The front arm comes last so the hand always reads against the body.
  armTo(c, 'pencil', hands.right, 1, body, detail, gloves);
}

// Mo: a neat rounded-corner pink block eraser with a tidy blue band overall, wide straps, brass
// buttons and a small pocket.
function drawMo(c, look, body, p, detail, time, opts) {
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const sleeve = ERASER_SLEEVE[(look && look.sleeve) || 'pearl'] || ERASER_SLEEVE.pearl;
  const model = (look && look.model) || 'school';
  const half = body.half;
  const top = body.crown;
  const bottom = body.bottom;
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const k = half / 46;
  const hands = handPoints('eraser', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.18, 14);

  armTo(c, 'eraser', hands.left, -1, body, detail, gloves);
  legTo(c, hip, body.bottom, feetPose.left, -1, detail, shoes, time);
  legTo(c, hip, body.bottom, feetPose.right, 1, detail, shoes, time);

  // The block: a neat rounded slab of pink rubber, cleanly inked. Every model gets its own corner
  // radius so the six blocks read differently at a glance.
  const radius = model === 'vinyl' ? 26 : model === 'kneaded' ? 34 : model === 'charcoal' ? 14 : model === 'chalk' ? 11 : model === 'ink' ? 21 : 18;
  const slab = (q) => q.roundRect(-half, top, half * 2, bottom - top, radius);
  inked(c, slab, RUBBER);
  c.save();
  c.beginPath();
  slab(c);
  c.clip();
  facet(c, (q) => q.rect(half * 0.44, top - 2, half * 0.7, bottom - top + 4), RUBBER_LO);
  c.restore();
  highlight(c, -half * 0.62, top + 13, Math.max(5, half * 0.12), 26, 0.4);
  rubberMaterialDetails(c, half, detail, opts.rubs);
  eraserModelDetails(c, model, half, top, detail);

  // The paper sleeve: a wrap that sits over the lower half of the block, a shade wider than the
  // rubber so it reads as card, with a folded top edge and a small printed label.
  const band = (q) => q.roundRect(-half - 2, MO_BAND_TOP, (half + 2) * 2, bottom - MO_BAND_TOP + 2,
    [3, 3, 18, 18]);
  // Two overall straps run up the block to the shoulders, so the blue wrap reads as dungarees
  // rather than a belt. Drawn before the band so the band covers their lower ends.
  if (detail >= 2) {
    for (const side of [-1, 1]) {
      const sx = side * half * 0.62;
      inked(c, (q) => q.roundRect(sx - 6.5, top + 3, 13, MO_BAND_TOP - top - 1, 4), sleeve.mid, DETAIL_W);
      facet(c, (q) => q.rect(side > 0 ? sx + 1 : sx - 4.5, top + 3, 4.2, MO_BAND_TOP - top - 1), sleeve.lo);
    }
  }
  inked(c, band, sleeve.mid);
  c.save();
  c.beginPath();
  band(c);
  c.clip();
  // The fold: a lighter strip along the top edge, and the shadowed right side of the wrap.
  facet(c, (q) => q.rect(-half - 3, MO_BAND_TOP, (half + 3) * 2, 4.2), sleeve.hi);
  facet(c, (q) => q.rect(half * 0.44, MO_BAND_TOP, half * 0.7, bottom - MO_BAND_TOP + 4), sleeve.lo);
  if (detail >= 2) {
    highlight(c, -half * 0.66, MO_BAND_TOP + 8, Math.max(4, half * 0.1), 14, 0.3);
  }
  c.restore();
  // The fold line, in ink, just under the light strip.
  detailLine(c, (q) => {
    q.moveTo(-half + 5, MO_BAND_TOP + 4.4);
    q.lineTo(half - 5, MO_BAND_TOP + 4.4);
  }, 2.2, INK, 0.6);

  // A cream label with two printed rules: the eraser's name plate, not a pocket.
  const labelY = MO_BAND_TOP + 11;
  const labelW = 30 * k;
  inked(c, (q) => q.roundRect(-labelW / 2, labelY, labelW, 15, 3.4), '#FFF3DC', DETAIL_W);
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(-labelW * 0.3, labelY + 5.4);
      q.lineTo(labelW * 0.3, labelY + 5.4);
      q.moveTo(-labelW * 0.2, labelY + 10.2);
      q.lineTo(labelW * 0.2, labelY + 10.2);
    }, 1.9, INK, 0.55);
    // One colour flash across the label's left end.
    c.save();
    c.globalAlpha *= 0.9;
    facet(c, (q) => q.roundRect(-labelW / 2 + 3.4, labelY + 3.4, 4.2, 8.2, 1.6), sleeve.mid);
    c.restore();
  }
  // Two brass rivets on the card wrap, one at each top corner.
  if (detail >= 2) {
    for (const side of [-1, 1]) {
      facet(c, (q) => q.arc(side * (half - 8), MO_BAND_TOP + 10.5, 3.1, 0, TAU), MIDNIGHT.brass);
      facet(c, (q) => q.arc(side * (half - 8) - 1, MO_BAND_TOP + 9.6, 1.0, 0, TAU), '#FFF3DC');
    }
  }
  // Crumbs on the fold: the block has been rubbed.
  const crumbs = p.crumbs ? 3 : 1;
  for (let i = 0; i < crumbs; i++) {
    facet(c, (q) => q.arc(half * 0.52 + i * 4 * k, MO_BAND_TOP + 1.5, 1.7 * k, 0, TAU), WOOD_LO);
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
  const bend = foot.y < -1 ? -10 * side : -3 * side;
  noodle(c, side * hipX, hipY, foot.x, foot.y - 10.5, bend, LIMB, 13, OUTLINE * 0.55);
  shoe(c, foot.x, foot.y, side, BOOT, detail, style, time);
}

function armTo(c, kind, hand, side, body, detail, style = 'white') {
  const shoulder = shoulderOf(kind, body);
  const sx = side * shoulder.x;
  const sy = shoulder.y;
  const dx = hand.x - sx;
  const dy = hand.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = side * clamp(12 - len * 0.06, 3, 12);
  noodle(c, sx, sy, hand.x, hand.y, bend, LIMB, 11.5, OUTLINE * 0.5);
  // The glove follows the arm, but only a little: fingers stay up unless the pose asks otherwise.
  const angle = clamp(Math.atan2(dx, -dy) * 0.3, -0.45, 0.45);
  glove(c, hand.x, hand.y, angle, hand.shape, detail, kind === 'eraser' ? 0.88 : 0.94, style);
}

/* ------------------------------------------------------------------ accessories (unchanged IDs) */
function accessories(c, kind, look, body, detail, time) {
  if (!look) return;
  // Mo's sticker sits on the free upper-right of the block, clear of his face and the sleeve label.
  if (look.decal && look.decal !== 'none') {
    if (kind === 'eraser') sticker(c, look.decal, -body.half * 0.56, -38, detail, null);
    else sticker(c, look.decal, 0, body.decal, detail, null);
  }
  if (look.topper && look.topper !== 'none') topper(c, kind, look.topper, 0, body.crown, detail, time);
}

/* ------------------------------------------------------------------ model details */
// A small four-point sparkle for the gold pencil and the night eraser.
function sparkle(c, x, y, r) {
  facet(c, (q) => {
    q.moveTo(x, y - r); q.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    q.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    q.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    q.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    q.closePath();
  }, '#FFF3B0');
}

// §5 bodies: small, readable body details per pencil model so the eight clicker / flat / colour /
// charcoal / editor / artist / gold pencils do not look like the same stick in another colour.
function pencilModelDetails(c, model, half, top, crown, detail) {
  if (detail < 2) return;
  if (model === 'mech') {
    // Clicker: a silver pocket clip on the right and two grip rings under the cone.
    inked(c, (q) => q.roundRect(half - 2.4, top + 16, 9.0, 42, 4.5), '#CBD6E4', DETAIL_W);
    detailLine(c, (q) => { q.moveTo(half + 1.2, top + 21); q.lineTo(half + 1.2, top + 49); }, 1.6, '#8C99AD', 0.9);
    facet(c, (q) => q.roundRect(-half + 4, top + 8, half * 2 - 8, 4.6, 2.2), '#FFF4C7');
    facet(c, (q) => q.roundRect(-half + 4, top + 15, half * 2 - 8, 3.0, 1.5), '#FFF4C7');
  } else if (model === 'carpenter') {
    // Flat: two wood-grain ticks on the left face.
    detailLine(c, (q) => {
      q.moveTo(-half + 6, top + 26); q.lineTo(-half + 15, top + 24);
      q.moveTo(-half + 6, top + 58); q.lineTo(-half + 13, top + 57);
    }, 1.8, WOOD_LO, 0.7);
  } else if (model === 'colour') {
    // Colour: two cream rings under the cone, like a box of colouring pencils.
    facet(c, (q) => q.roundRect(-half + 2.6, top + 15, half * 2 - 5.2, 6.2, 3.0), '#FFF3DC');
    facet(c, (q) => q.roundRect(-half + 2.6, top + 25, half * 2 - 5.2, 4.4, 2.2), '#FFF3DC');
  } else if (model === 'charcoal') {
    // Charcoal: a cream paper wrap round the middle with two rows of sketch hatches.
    inked(c, (q) => q.roundRect(-half + 1.4, top + 14, half * 2 - 2.8, 30, 3.2), '#F3E3BC', DETAIL_W);
    detailLine(c, (q) => {
      for (const dx of [-10, -3, 4]) {
        q.moveTo(dx, top + 23); q.lineTo(dx + 7, top + 23);
        q.moveTo(dx + 1, top + 32); q.lineTo(dx + 8, top + 32);
      }
    }, 1.6, INK, 0.55);
  } else if (model === 'redEditor') {
    // Editor: a dusty-blue checking band under the cone with a cream rule.
    facet(c, (q) => q.roundRect(-half + 2.4, top + 13, half * 2 - 4.8, 7.0, 3.2), '#4F6F96');
    facet(c, (q) => q.roundRect(-half + 2.4, top + 23, half * 2 - 4.8, 3.0, 1.5), '#FFF3DC');
  } else if (model === 'artist') {
    // Artist: three paint daubs low on the left face, clear of the smile.
    facet(c, (q) => q.arc(-half * 0.46, -78, 3.6, 0, TAU), MIDNIGHT.rose);
    facet(c, (q) => q.arc(-half * 0.12, -73, 3.1, 0, TAU), '#3C9A5F');
    facet(c, (q) => q.arc(-half * 0.46, -68, 2.8, 0, TAU), MIDNIGHT.mustard);
  } else if (model === 'gold') {
    // Gold: two small sparkles beside the cone.
    sparkle(c, -half - 7, crown + 20, 5.2);
    sparkle(c, half + 6, crown + 6, 3.8);
  }
}

// §5 bodies: the same idea for the six eraser models: gloss, flour, chalk, board wood or ink duo.
function eraserModelDetails(c, model, half, top, detail) {
  if (detail < 2) return;
  if (model === 'vinyl') {
    // Snowslab: two glossy streaks on the upper left.
    c.save();
    c.globalAlpha *= 0.55;
    facet(c, (q) => q.roundRect(-half * 0.72, top + 10, half * 0.12, 30, 5), '#FFFFFF');
    facet(c, (q) => q.roundRect(-half * 0.56, top + 14, half * 0.05, 18, 3), '#FFFFFF');
    c.restore();
  } else if (model === 'kneaded') {
    // Dough: three flour spots and a soft thumb dent on the right.
    for (const [dx, dy, r] of [[half * 0.5, top + 14, 2.6], [half * 0.62, top + 22, 2.0], [half * 0.42, top + 24, 1.8]]) {
      facet(c, (q) => q.arc(dx, dy, r, 0, TAU), '#FFF3DC');
    }
    c.save();
    c.globalAlpha *= 0.4;
    facet(c, (q) => q.ellipse(half * 0.62, top + 40, 9, 12, 0.2, 0, TAU), RUBBER_LO);
    c.restore();
  } else if (model === 'charcoal') {
    // Night: a chalk doodle star and a little tick on the upper right.
    sparkle(c, half * 0.58, top + 22, 6.2);
    detailLine(c, (q) => { q.moveTo(half * 0.3, top + 34); q.quadraticCurveTo(half * 0.36, top + 42, half * 0.48, top + 43); }, 2, '#FFF3DC', 0.85);
  } else if (model === 'chalk') {
    // Board: chalk-dust specks and two soft chalk strokes on the upper right, clear of the face.
    for (const [dx, dy, r] of [[half * 0.52, top + 13, 2.2], [half * 0.66, top + 20, 1.6], [half * 0.5, top + 36, 1.8], [half * 0.72, top + 40, 2.4]]) {
      facet(c, (q) => q.arc(dx, dy, r, 0, TAU), '#FFFDF7');
    }
    detailLine(c, (q) => {
      q.moveTo(half * 0.42, top + 28); q.lineTo(half * 0.74, top + 31);
    }, 2.2, '#FFFDF7', 0.7);
  } else if (model === 'ink') {
    // Duo: a darker rubber panel on the right and a dusty-blue drop badge on the left.
    c.save();
    c.globalAlpha *= 0.5;
    facet(c, (q) => q.roundRect(half * 0.72, top + 8, half * 0.2, 34, 6), RUBBER_LO);
    c.restore();
    facet(c, (q) => q.arc(-half * 0.62, top + 22, 4.6, 0, TAU), '#4F6F96');
    facet(c, (q) => q.arc(-half * 0.62 - 1.4, top + 20.4, 1.3, 0, TAU), '#FFFFFF');
  }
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
  c.roundRect(-half * 0.52, -124, Math.max(3.2, half * 0.16), 58, 2.4);
  c.fill();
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
