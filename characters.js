/* Pencil & Eraser — the cast, drawn to Chloe's reference sheet (2027-01-02).
 *
 * Both leads are flat cartoon stationery with a thick warm-black ink outline, one soft shade shape
 * and one light shape. Tilly is a tall yellow hex pencil: a rounded graphite tip, a peach wood cone
 * with a scalloped lacquer edge, vertical colour bands (light left, mid centre, shade right), two
 * big solid ink oval eyes and a wide open smile with a rose tongue. Mo is a tall cream block eraser
 * with a salmon cap over the top third, solid ink oval eyes, two rose cheeks and the same open
 * smile. Limbs are short charcoal tubes; hands are cream mittens with a cuff; shoes are chunky
 * high-top sneakers with a cream toe cap and sole (teal for Tilly, pink for Mo).
 *
 * The public API is unchanged: drawCharacter / drawPortrait paint a role at the origin (feet on y=0,
 * up the negative y axis). The palette and primitives live in character-kit.js, the wardrobe in
 * character-wardrobe.js and character-outfits.js, and the trail, dances and supporting cast in
 * character-extras.js; everything is re-exported here.
 */
import {
  PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES,
  TOOL_ANCHORS, MIDNIGHT,
} from './theme.js';
import {
  TAU, INK, PAPER, OUTLINE, DETAIL_W, LIMB, BOOT, WOOD, WOOD_LO, GRAPHITE, GRAPHITE_HI,
  RUBBER, RUBBER_LO, RUBBER_HI, RUBBER_PINK, RUBBER_PINK_LO, RUBBER_PINK_HI,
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
// Sheet measurements mapped to local units (5.26 px per unit on the 1536x1024 reference).
const FACE_Y = { pencil: -93, eraser: -85 };
const MOUTH_Y = { pencil: -77, eraser: -70 };
const BLUSH_X = 20.4;
const REST_HAND = {
  pencil: { x: 41, y: -52 },
  eraser: { x: 45, y: -49 },
};
// The clips in animation-clips.js are authored in Tilly's rest frame; Mo's hands take the delta.
const CLIP_REST = { x: 42, y: -62 };

// Body outline weight and limb tube (units). The sheet's outline is heavy and round.
const BODY_W = 3.3;
const LIMB_W = 6.4;
const LIMB_RIM = 2.2;

// `half` is half the body width, `crown` the top of the head, `wood`/`top` the sharpened cone,
// `decal` where a sticker sits, `hip` and `foot` the limb mounts. Every value is in local units.
const PENCIL_BODIES = {
  hb: { label: 'Hex', half: 31, width: 31, crown: -172, top: -126, wood: -150, decal: -88, hip: 14.5, foot: 18.5 },
  mech: { label: 'Clicker', half: 29, width: 29, crown: -164, top: -126, wood: -148, decal: -88, hip: 14, foot: 18 },
  carpenter: { label: 'Flat', half: 32, width: 32, crown: -167, top: -125, wood: -148, decal: -88, hip: 15, foot: 19 },
  colour: { label: 'Colour', half: 30, width: 30, crown: -160, top: -124, wood: -146, decal: -84, hip: 14, foot: 18 },
  charcoal: { label: 'Charcoal', half: 31, width: 31, crown: -158, top: -122, wood: -144, decal: -84, hip: 14, foot: 18 },
  redEditor: { label: 'Editor', half: 30, width: 30, crown: -170, top: -128, wood: -152, decal: -90, hip: 14, foot: 18 },
  artist: { label: 'Artist', half: 28, width: 28, crown: -164, top: -126, wood: -148, decal: -88, hip: 13.5, foot: 17.5 },
  gold: { label: 'Gold', half: 30, width: 30, crown: -168, top: -128, wood: -150, decal: -90, hip: 14, foot: 18 },
};

// The cream block is taller than wide: 73 wide and 105 tall on the sheet.
const ERASER_BODIES = {
  school: { label: 'Block', half: 37, width: 37, crown: -139, bottom: -32.5, decal: -46, hip: 16, foot: 20 },
  vinyl: { label: 'Snowslab', half: 39, width: 39, crown: -137, bottom: -32.5, decal: -44, hip: 16.5, foot: 20 },
  kneaded: { label: 'Dough', half: 40, width: 40, crown: -134, bottom: -32.5, decal: -44, hip: 17, foot: 20.5 },
  charcoal: { label: 'Night', half: 35, width: 35, crown: -139, bottom: -32.5, decal: -44, hip: 15.5, foot: 19.5 },
  chalk: { label: 'Board', half: 41, width: 41, crown: -135, bottom: -32.5, decal: -46, hip: 17, foot: 21 },
  ink: { label: 'Duo', half: 38, width: 38, crown: -137, bottom: -32.5, decal: -44, hip: 16, foot: 20 },
};

export const BODIES = Object.freeze({
  pencil: Object.freeze(PENCIL_BODIES),
  eraser: Object.freeze(ERASER_BODIES),
});

const PENCIL_FACE = FACE_Y.pencil;
const ERASER_FACE = FACE_Y.eraser;
const PENCIL_BOTTOM = -34.5;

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
// Flat printed eyes: one large solid ink oval per eye, taller than wide, no catchlight.
const EYE_RX = 5.2;
const EYE_RY = 9.8;

function eye(c, x, y, lookX, lookY, mode, detail, side) {
  if (mode === 'closed' || mode === 'happy') {
    detailLine(c, (q) => {
      q.moveTo(x - 6.8, y - 0.8);
      q.quadraticCurveTo(x, y + 5.2, x + 6.8, y - 0.8);
    }, 4.0);
    return;
  }
  if (mode === 'x') {
    detailLine(c, (q) => {
      q.moveTo(x - 6.0, y - 7.0);
      q.lineTo(x + 6.0, y + 7.0);
      q.moveTo(x + 6.0, y - 7.0);
      q.lineTo(x - 6.0, y + 7.0);
    }, 3.8);
    return;
  }
  const tall = detail >= 2 ? 1 : 0.88;
  const ox = clamp(lookX, -1, 1) * 1.6;
  const oy = clamp(lookY, -1, 1) * 2.2;
  facet(c, (q) => q.ellipse(x + ox, y + oy, EYE_RX, EYE_RY * tall, 0, 0, TAU), INK);
  if (mode === 'star') starPupil(c, x + ox, y + oy, 3.6);
}

// Six mouths (spec §3): smile, grin, o, wobble, grit, sly — plus a small x for the hurt frame.
// smile and grin are the sheet's open smile: a D-shaped dark mouth with a rose tongue.
function mouth(c, x, y, mode, detail) {
  if (detail < 1) return;
  c.save();
  c.translate(x, y);
  mouthShape(c, mode, detail);
  c.restore();
}

const TONGUE = '#FA7B74';

function openSmile(c, hw, top, h, detail) {
  const build = (q) => {
    q.moveTo(-hw, top);
    q.quadraticCurveTo(0, top + 1.4, hw, top);
    q.quadraticCurveTo(hw + 0.5, h * 0.62, 0, h);
    q.quadraticCurveTo(-hw - 0.5, h * 0.62, -hw, top);
    q.closePath();
  };
  inked(c, build, INK, 2.4);
  if (detail >= 2) {
    c.save();
    c.beginPath();
    build(c);
    c.clip();
    facet(c, (q) => q.ellipse(0, (top + h) * 0.5 + (h - top) * 0.22, hw * 0.6, (h - top) * 0.34, 0, 0, TAU), TONGUE);
    c.restore();
  }
}

function mouthShape(c, mode, detail) {
  if (mode === 'grin') { openSmile(c, 8.4, -6.0, 6.2, detail); return; }
  if (mode === 'o') {
    // Surprised O: a rounder open mouth, same ink and tongue.
    inked(c, (q) => {
      q.moveTo(-6.2, -4.4);
      q.quadraticCurveTo(0, -5.2, 6.2, -4.4);
      q.quadraticCurveTo(7.8, 3.6, 0, 7.4);
      q.quadraticCurveTo(-7.8, 3.6, -6.2, -4.4);
      q.closePath();
    }, INK, 2.2);
    if (detail >= 2) {
      c.save();
      c.beginPath();
      c.ellipse(0, 3.0, 3.6, 3.0, 0, 0, TAU);
      c.fillStyle = TONGUE;
      c.fill();
      c.restore();
    }
    return;
  }
  if (mode === 'grit') {
    inked(c, (q) => q.roundRect(-9.2, -4.8, 18.4, 9.8, 4.0), '#FFF3DC', 2.4);
    if (detail >= 2) {
      detailLine(c, (q) => {
        q.moveTo(-3.0, -4);
        q.lineTo(-3.0, 4.4);
        q.moveTo(3.0, -4);
        q.lineTo(3.0, 4.4);
      }, 2, INK, 0.65);
    }
    return;
  }
  if (mode === 'wobble') {
    detailLine(c, (q) => {
      q.moveTo(-9.4, 1);
      q.quadraticCurveTo(-6, -3, -2.2, 1);
      q.quadraticCurveTo(1.8, 5, 5.6, 1);
      q.quadraticCurveTo(8.2, -1.6, 10, 0);
    }, 3.6);
    return;
  }
  if (mode === 'sly') {
    detailLine(c, (q) => {
      q.moveTo(-8.6, 2);
      q.quadraticCurveTo(0, 7.8, 9.8, -1.8);
    }, 3.6);
    return;
  }
  if (mode === 'x') {
    detailLine(c, (q) => {
      q.moveTo(-5.6, -3.0);
      q.lineTo(5.6, 4.6);
      q.moveTo(5.6, -3.0);
      q.lineTo(-5.6, 4.6);
    }, 3.4);
    return;
  }
  // The resting smile: the sheet's open smile.
  openSmile(c, 8.2, -6.0, 6.2, detail);
}

const MOUTH_FOR = {
  idle: 'smile', happy: 'grin', cheer: 'grin', curious: 'grin', eager: 'grin', focus: 'grit',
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
  const gap = kind === 'eraser' ? 13.2 : 11.5;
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
  mouth(c, 0, MOUTH_Y[kind], p.mouth || 'smile', detail);
  // Mo wears two flat rose cheeks beside the mouth; Tilly's face is eyes and mouth only.
  if (kind === 'eraser') {
    for (const side of [-1, 1]) facet(c, (q) => q.ellipse(side * BLUSH_X, MOUTH_Y.eraser - 3.2, 4.6, 3.8, 0, 0, TAU), '#FD8E85');
  }
  faceExtras(c, { x: 0, y }, look && look.face, detail);
}

/* ------------------------------------------------------------------ the two leads */
// Tilly: a tall yellow hex pencil. Graphite tip, peach cone with a scalloped lacquer edge, a
// straight barrel in three flat colour bands and the sheet's big eyes over an open smile.
function drawTilly(c, look, body, p, detail, time, opts) {
  const finish = PENCIL_FINISH[(look && look.finish) || 'honey'] || PENCIL_FINISH.honey;
  const gloves = (look && look.gloves) || 'white';
  const shoes = (look && look.shoes) || 'classic';
  const half = body.half;
  const top = body.top;
  const crown = body.crown;
  const hip = body.hip;
  const foot = body.foot;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const bottom = PENCIL_BOTTOM;
  const barrelH = bottom - top;
  const hands = handPoints('pencil', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.08, 16);

  // Back arm, then legs, then the body: the sheet's draw order.
  armTo(c, 'pencil', hands.left, -1, body, detail, gloves);
  legTo(c, hip, bottom, feetPose.left, -1, detail, shoes, time);
  legTo(c, hip, bottom, feetPose.right, 1, detail, shoes, time);

  const waveAmp = 3.5;
  const wave = (x) => top + waveAmp * (1 + Math.cos((3 * Math.PI * x) / half));
  const gy = top - 24;                        // where the graphite meets the cone sides
  const cy = top - 20;                        // the graphite's lower edge sags at the centre
  const gx = half * ((gy - crown) / (top - crown));   // cone half-width at that height

  // 1. The barrel: one rounded block in the finish colour, with a flat light band on the left, a
  // flat shade band on the right and a soft shade along the bottom.
  const barrel = (q) => {
    q.moveTo(-half, top + 2);
    q.quadraticCurveTo(-half, top, -half + 2, top);
    q.lineTo(half - 2, top);
    q.quadraticCurveTo(half, top, half, top + 2);
    q.lineTo(half, bottom - 11);
    q.quadraticCurveTo(half, bottom + 1.0, half * 0.48, bottom + 1.6);
    q.quadraticCurveTo(0, bottom + 2.4, -half * 0.48, bottom + 1.6);
    q.quadraticCurveTo(-half, bottom + 1.0, -half, bottom - 11);
    q.closePath();
  };
  inked(c, barrel, finish.mid, BODY_W);
  c.save();
  c.beginPath();
  barrel(c);
  c.clip();
  facet(c, (q) => q.rect(-half - 1, top - 2, half * 0.44, barrelH + 10), finish.hi);
  facet(c, (q) => q.rect(half * 0.52, top - 2, half * 0.52, barrelH + 10), finish.lo);
  facet(c, (q) => q.ellipse(0, bottom + 3.0, half * 1.02, 8.0, 0, 0, TAU), '#F09A0E');
  c.restore();
  // The ink rim is redrawn over the clipped bands so the silhouette stays crisp.
  strokePath(c, barrel, BODY_W);
  pencilMaterialDetails(c, half, detail, time, !!(opts.reduceMotion || opts.reduce));

  // 2. The cone: peach wood with a lighter left face and a warmer right face, its lower edge the
  // scalloped lacquer wave (three dips, peaks at the corners and in between).
  const scallop = [];
  for (let i = 0; i <= 48; i++) {
    const x = half - (i / 48) * half * 2;
    scallop.push([x, wave(x)]);
  }
  const conePath = (q) => {
    q.moveTo(-half, top);
    q.lineTo(-half * 0.1, crown + 5.0);
    q.quadraticCurveTo(0, crown - 1.6, half * 0.1, crown + 5.0);
    q.lineTo(half, top);
    for (const [x, y] of scallop) q.lineTo(x, y);
    q.closePath();
  };
  facet(c, conePath, WOOD);
  c.save();
  c.beginPath();
  conePath(c);
  c.clip();
  // Light left plane of the cone; warmer right plane.
  facet(c, (q) => {
    q.moveTo(-half + 1, top + 2);
    q.lineTo(-half * 0.08, crown + 6);
    q.lineTo(-half * 0.02, top + 6);
    q.lineTo(-half * 0.4, top + 2);
    q.closePath();
  }, '#FDE5BB');
  facet(c, (q) => {
    q.moveTo(half - 1, top + 2);
    q.lineTo(half * 0.08, crown + 6);
    q.lineTo(half * 0.2, top + 4);
    q.lineTo(half * 0.55, top + 2);
    q.closePath();
  }, '#FBC489');
  c.restore();
  // The cone sides and tip carry the ink outline; the scalloped edge gets the dark orange line.
  strokePath(c, (q) => {
    q.moveTo(-half, top);
    q.lineTo(-half * 0.1, crown + 5.0);
    q.quadraticCurveTo(0, crown - 1.6, half * 0.1, crown + 5.0);
    q.lineTo(half, top);
  }, BODY_W);
  detailLine(c, (q) => {
    q.moveTo(scallop[0][0], scallop[0][1]);
    for (let i = 1; i < scallop.length; i++) q.lineTo(scallop[i][0], scallop[i][1]);
  }, 2.6, '#D06F03');

  // 3. The graphite: a wide dark cap over the tip whose lower edge sags in the centre.
  const graphitePath = (q) => {
    q.moveTo(-gx, gy);
    q.quadraticCurveTo(0, cy + (cy - gy), gx, gy);
    q.lineTo(half * 0.1, crown + 5.0);
    q.quadraticCurveTo(0, crown - 1.6, -half * 0.1, crown + 5.0);
    q.closePath();
  };
  facet(c, graphitePath, GRAPHITE);
  c.save();
  c.beginPath();
  graphitePath(c);
  c.clip();
  facet(c, (q) => {
    q.moveTo(-gx * 0.96, gy - 1);
    q.lineTo(-half * 0.09, crown + 5.4);
    q.lineTo(-half * 0.03, crown + 5.4);
    q.lineTo(-gx * 0.34, gy - 2);
    q.closePath();
  }, GRAPHITE_HI);
  c.restore();
  detailLine(c, (q) => {
    q.moveTo(-gx, gy);
    q.quadraticCurveTo(0, cy + (cy - gy), gx, gy);
  }, 2.2, INK);
  if (p.smearTips) {
    for (let i = 1; i <= 2; i++) {
      c.save();
      c.globalAlpha *= 0.22;
      facet(c, (q) => {
        q.moveTo(-4, grayMid);
        q.quadraticCurveTo(i * 10, grayMid - 12, i * 15, crown + i * 4);
        q.quadraticCurveTo(4, grayMid - 4, 4, grayMid);
      }, GRAPHITE);
      c.restore();
    }
  }

  if (!p.smear) {
    face(c, 'pencil', p, look, detail);
    accessories(c, 'pencil', look, body, detail, time);
  }

  // The front arm comes last so the hand always reads against the body.
  armTo(c, 'pencil', hands.right, 1, body, detail, gloves);
}

// Mo: a tall cream block eraser with a salmon cap over the top third. The cap's lower edge arcs
// gently up in the middle; the cap is the sleeve the customiser tints.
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
  const hands = handPoints('eraser', p, lean, detail);
  const feetPose = footPoints(p, foot * 1.06, 14);
  const ears = body.ears;

  armTo(c, 'eraser', hands.left, -1, body, detail, gloves);
  legTo(c, hip, bottom, feetPose.left, -1, detail, shoes, time, RUBBER_PINK);
  legTo(c, hip, bottom, feetPose.right, 1, detail, shoes, time, RUBBER_PINK);

  // The block: a tall rounded slab of cream rubber, cleanly inked. Top corners are rounder than
  // the bottom ones, as on the sheet.
  const block = (q) => q.roundRect(-half, top, half * 2, bottom - top, [15, 15, 11, 11]);
  inked(c, block, RUBBER, BODY_W);
  c.save();
  c.beginPath();
  block(c);
  c.clip();
  // Right and bottom shade in a warmer cream, and a soft light on the upper left.
  facet(c, (q) => q.rect(half * 0.72, top, half * 0.5, bottom - top + 4), RUBBER_LO);
  facet(c, (q) => q.ellipse(0, bottom + 1.0, half * 1.06, 8.0, 0, 0, TAU), RUBBER_LO);

  // The cap: top third, its lower edge a shallow arc that rises at the centre.
  const capEdge = (q, dir) => {
    const sideY = top + (bottom - top) * 0.42;
    const midY = top + (bottom - top) * 0.36;
    if (dir > 0) q.quadraticCurveTo(0, midY - (sideY - midY) * 0.9, half, sideY);
    else q.quadraticCurveTo(0, midY - (sideY - midY) * 0.9, -half, sideY);
  };
  const capPath = (q) => {
    q.moveTo(-half - 2, top - 2);
    q.lineTo(half + 2, top - 2);
    q.lineTo(half + 2, top + (bottom - top) * 0.42);
    capEdge(q, -1);
    q.lineTo(-half - 2, top - 2);
    q.closePath();
  };
  facet(c, capPath, sleeve.mid);
  c.save();
  c.beginPath();
  capPath(c);
  c.clip();
  // Gloss on the top-left corner of the cap and a shadow down its right side.
  facet(c, (q) => q.ellipse(-half * 0.56, top + 7.0, half * 0.74, 14.0, -0.08, 0, TAU), sleeve.hi);
  facet(c, (q) => q.rect(half * 0.62, top - 2, half * 0.5, (bottom - top) * 0.5), sleeve.lo);
  c.restore();
  c.restore();
  // Ink rim over the clipped bands, then the cap's soft edge in a deeper tone.
  strokePath(c, block, BODY_W);
  detailLine(c, (q) => {
    const sideY = top + (bottom - top) * 0.42;
    const midY = top + (bottom - top) * 0.36;
    q.moveTo(-half + 2.0, sideY - 0.4);
    q.quadraticCurveTo(0, midY - (sideY - midY) * 0.9 - 0.4, half - 2.0, sideY - 0.4);
  }, 1.6, sleeve.lo, 0.4);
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
    ? { x: body.half * 0.94, y: -67 }
    : { x: body.half * 0.92, y: -70 };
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

function legTo(c, hipX, hipY, foot, side, detail, style = 'classic', time = 0, colour = BOOT) {
  const bend = foot.y < -1 ? -10 * side : -2.5 * side;
  const ankleY = foot.y - 12.5;
  noodle(c, side * hipX, hipY + 2, foot.x, ankleY, bend, LIMB, LIMB_W, LIMB_RIM);
  // The chunky sneaker sits outboard of the ankle, toe pointing outward.
  shoe(c, foot.x + side * 4.0, foot.y, side, colour, detail, style, time);
}

function armTo(c, kind, hand, side, body, detail, style = 'white') {
  const shoulder = shoulderOf(kind, body);
  const sx = side * shoulder.x;
  const sy = shoulder.y;
  const dx = hand.x - sx;
  const dy = hand.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const bend = -side * clamp(2.6 - len * 0.02, 0.8, 2.6);
  noodle(c, sx, sy, hand.x, hand.y, bend, LIMB, LIMB_W, LIMB_RIM);
  // The glove follows the arm, but only a little: fingers stay up unless the pose asks otherwise.
  const angle = clamp(Math.atan2(dx, -dy) * 0.3, -0.45, 0.45);
  glove(c, hand.x, hand.y, angle, hand.shape, detail, kind === 'eraser' ? 0.98 : 1.0, style);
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
  c.globalAlpha = reduce ? 0.16 : 0.16 + Math.sin(time * 2.2) * 0.03;
  c.fillStyle = '#FFE080';
  c.beginPath();
  c.roundRect(-half * 0.66, -114, Math.max(3.2, half * 0.14), 46, 2.4);
  c.fill();
  c.restore();
}

function rubberMaterialDetails(c, half, detail, rubs) {
  if (detail < 2) return;
  c.save();
  c.globalAlpha = 0.2 + Math.min(0.18, (rubs || 0) * 0.01);
  c.fillStyle = RUBBER_LO;
  c.beginPath();
  c.ellipse(half * 0.72, -70, 4.6, 2.2, -0.5, 0, TAU);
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
  facet(c, (q) => q.ellipse(0, 0, body.half * 1.25 + 14, 6, 0, 0, TAU), INK);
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
  const halfW = Math.max(body.half * 1.2, REST_HAND[kind].x + 14);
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
