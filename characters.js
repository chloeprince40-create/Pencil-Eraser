/* Pencil & Eraser — the cast, drawn in crayon and coloured pencil on warm cream paper.
 *
 * Tilly is a tall warm orange-yellow pencil: three vertical facet panels with thin edge lines and
 * light vertical grain, a wide wood cone with straight tapering sides and a scalloped paint edge, a
 * bold dark graphite tip, thick dark-brown limbs with bent elbows, big cream mitten paws and canvas
 * sneakers (teal), with a wide deep-teal band running diagonally from lower left up to the right.
 * Mo is a cream block eraser that is taller than wide with a fairly flat bottom: a pink top third
 * with a wavy edge and crayon hatch, two thick folded corner flaps (cream outside, soft pink sliver,
 * fold line), a wide straight horizontal teal band, big cream mitten paws and pink canvas sneakers
 * with cream toe caps and soles.
 *
 * Every fill has light pencil grain; bands and pink are hatched. Outlines are thick dark brown-black
 * sketchy lines that wobble slightly. There are no gradients, no blurs and no per-frame random: the
 * wobble uses a seeded hash and the grain is one cached pattern canvas. The boil swaps three fixed
 * offsets eight times a second off the passed-in clock.
 *
 * The public API is unchanged: drawCharacter / drawPortrait paint a role at the origin (feet on y=0,
 * up the negative y axis) with CHAR_SCALE = 140 local units to a tile.
 */
import {
  PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES,
  MIDNIGHT,
} from './theme.js';
import {
  TAU, INK, PAPER, OUTLINE, DETAIL_W, GLOVE, WOOD, WOOD_LO, WOOD_HI, GRAPHITE, GRAPHITE_HI,
  FERRULE, RUBBER, RUBBER_LO, RUBBER_HI, RUBBER_PINK, RUBBER_PINK_LO, RUBBER_PINK_HI,
  PENCIL_ERASER, PENCIL_ERASER_LO, TEAL, TEAL_LO, TEAL_HI, CHEEK,
  clamp, num, inked, facet, detailLine, highlight, rrectPath, pathPoly, pathSmooth,
  crayonShape, crayonPatch, crayonLine, sketchStroke, wobblePts, limbArc, groundHatch,
  grainPattern, hash01, setSketchFrame, sketchFrame, verticalGrain,
} from './character-kit.js';
import {
  PENCIL_FACE, REST_HAND, bodyOf, eraserFaceY, eraserBandTop,
  tillyBodyPts, coneBuild, leadBuild, moBodyPts, moFlap,
  handPoints, footPoints, legTo, armTo, accessories, BODIES, CHAR_ANCHORS, ANCHOR_NAMES,
} from './character-body.js';
import { face, MOUTH_FOR, MOUTH_ALIAS, BROW_FOR, EYES_FOR } from './character-face.js';
import { drawTrail, drawGhostSprite } from './character-extras.js';

export { PENCIL_FINISH, ERASER_SLEEVE, CHAR_SCALE, CHAR_HEIGHT, CHAR_TILES, CHAR_WIDTH_TILES } from './theme.js';
export { INK, PAPER, PAPER_HI, OUTLINE, INK_COLOUR } from './character-kit.js';
export { GLOVE_STYLES, SHOE_STYLES } from './character-outfits.js';
export { TRAIL_STYLES, DANCE_STYLES, drawTrail, drawGhostSprite, dancePose, drawSharp, drawDot } from './character-extras.js';
export { BODIES, CHAR_ANCHORS, ANCHOR_NAMES };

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
  // The graphite wedge is the top part of one triangle: its base width matches the cone's taper.
  const leadW = Math.max(6, (half + 0.6) * clamp((leadBase - crown) / (top - 1 - crown), 0.15, 0.8));
  const faceY = PENCIL_FACE;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const hands = handPoints('pencil', p, lean, detail);
  const feetPose = footPoints(p, foot, 16);

  // Back arm, then legs, then the body: the spec's draw order.
  armTo(c, 'pencil', hands.left, -1, body, faceY, detail, gloves);
  legTo(c, hip, bottom - 2, feetPose.left, -1, detail, shoes, time, TEAL);
  legTo(c, hip, bottom - 2, feetPose.right, 1, detail, shoes, time, TEAL);

  // Paint body: hand-cut, slightly irregular, warm orange-yellow with three vertical facet panels.
  const rawBody = tillyBodyPts(body);
  const bodyPts = wobblePts(rawBody, 1.2, 11);
  const bodyBuild = (q) => pathSmooth(q, bodyPts, true);
  const bodyBox = [-half - 8, top - 4, half * 2 + 16, bottom - top + 10];
  crayonShape(c, bodyPts, finish.mid, {
    smooth: true, weight: 0, bbox: bodyBox, seed: 11, grainAlpha: 0.32,
  });
  const panelX = half * 0.36;
  c.save();
  c.beginPath(); bodyBuild(c); c.clip();
  // Three flat vertical facet panels: lit left, main front, shaded right.
  const baseP = c.globalAlpha;
  c.globalAlpha = baseP * 0.55; c.fillStyle = finish.hi;
  c.fillRect(-half - 8, top - 4, half - panelX + 8, bottom - top + 10);
  c.globalAlpha = baseP * 0.62; c.fillStyle = finish.lo;
  c.fillRect(panelX, top - 4, half - panelX + 8, bottom - top + 10);
  c.globalAlpha = baseP;
  // Light pencil grain, mostly vertical, never a grey crosshatch.
  verticalGrain(c, bodyBox, finish.lo, 0.3, 8.0, 11);
  verticalGrain(c, bodyBox, '#8A5310', 0.16, 11.0, 12);
  verticalGrain(c, bodyBox, finish.hi, 0.36, 14.0, 13);
  // Thin edge lines between the three panels.
  detailLine(c, (q) => { q.moveTo(-panelX, top + 4); q.lineTo(-panelX, bottom - 2); }, 2.0, INK, 0.55);
  detailLine(c, (q) => { q.moveTo(panelX, top + 4); q.lineTo(panelX, bottom - 2); }, 2.0, INK, 0.55);
  detailLine(c, (q) => { q.moveTo(-panelX + 1.8, top + 8); q.lineTo(-panelX + 1.8, bottom - 6); }, 1.1, finish.hi, 0.45);
  c.restore();

  // Wide deep-teal band wrapping diagonally from lower left up to the right, clipped to the body.
  const leftTop = bottom - 26;
  const rightTop = bottom - 56;
  const bandH = 28;
  const bandPts = wobblePts([
    [-half - 8, leftTop], [0, (leftTop + rightTop) / 2 - 1.5], [half + 8, rightTop],
    [half + 8, rightTop + bandH], [0, (leftTop + rightTop) / 2 + bandH - 1.0], [-half - 8, leftTop + bandH],
  ], 0.9, 17);
  c.save();
  c.beginPath(); bodyBuild(c); c.clip();
  const bandBuild = (q) => pathPoly(q, bandPts, true);
  crayonPatch(c, bandBuild, bandCol, bodyBox, { hatch: bandLo, hatchAlpha: 0.52, hatchSpacing: 5.8, seed: 17, grainAlpha: 0.36 });
  verticalGrain(c, bodyBox, bandLo, 0.18, 10.0, 19);
  sketchStroke(c, (q) => { q.moveTo(-half - 8, leftTop); q.quadraticCurveTo(0, (leftTop + rightTop) / 2 - 1.5, half + 8, rightTop); }, 2.6, INK, 0.85);
  sketchStroke(c, (q) => { q.moveTo(-half - 8, leftTop + bandH); q.quadraticCurveTo(0, (leftTop + rightTop) / 2 + bandH - 1.0, half + 8, rightTop + bandH); }, 2.6, INK, 0.85);
  sketchStroke(c, (q) => { q.moveTo(-half - 8, leftTop + 1.6); q.quadraticCurveTo(0, (leftTop + rightTop) / 2, half + 8, rightTop + 1.6); }, 1.2, bandHi, 0.35);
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
  verticalGrain(c, coneBox, WOOD_LO, 0.24, 9.0, 23);
  verticalGrain(c, coneBox, WOOD_HI, 0.3, 13.0, 24);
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

  // Graphite wedge: dark brown, hatched crayon, continuing the cone's taper to the point.
  const lead = leadBuild(leadW, leadBase, crown, 27);
  const leadBox = [-leadW - 3, crown - 3, leadW * 2 + 6, leadBase - crown + 7];
  crayonPatch(c, lead, GRAPHITE, leadBox, {
    hatch: '#1E140E', hatchAlpha: 0.6, hatchSpacing: 3.8, hatchSlope: -0.85, seed: 27, grainAlpha: 0.4,
  });
  c.save();
  c.beginPath(); lead(c); c.clip();
  // Lighter crayon streak on the left of the lead.
  facet(c, (q) => {
    q.moveTo(-leadW * 0.82, leadBase);
    q.lineTo(-1.6, crown + 3.0);
    q.lineTo(-0.4, crown + 3.0);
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
  // Outline only the two sloping sides and the point; the cone's base line is the divider.
  sketchStroke(c, (q) => {
    q.moveTo(-leadW, leadBase);
    q.lineTo(-2.0, crown + 2.2);
    q.quadraticCurveTo(0, crown, 2.0, crown + 2.2);
    q.lineTo(leadW, leadBase);
  }, 3.8, INK);

  if (!p.smear) {
    face(c, p, look, detail, faceY);
    accessories(c, 'pencil', look, body, detail, time);
  }

  // The front arm comes last so the hand always reads against the body.
  armTo(c, 'pencil', hands.right, 1, body, faceY, detail, gloves);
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
  const bandH = 24;
  const lean = clamp(num(p.lean, 0), -30, 30);
  const hands = handPoints('eraser', p, lean, detail);
  const feetPose = footPoints(p, foot, 14);

  armTo(c, 'eraser', hands.left, -1, body, faceY, detail, gloves);
  legTo(c, hip, bottom - 2, feetPose.left, -1, detail, shoes, time, RUBBER_PINK);
  legTo(c, hip, bottom - 2, feetPose.right, 1, detail, shoes, time, RUBBER_PINK);

  // Mo's signature rubber block: upright, flat side facets, fairly flat bottom.
  const bodyPts = wobblePts(moBodyPts(body), 1.1, 23);
  const bodyBuild = (q) => pathSmooth(q, bodyPts, true);
  const bodyBox = [-half - 8, top - 4, half * 2 + 16, bottom - top + 10];
  crayonShape(c, bodyPts, RUBBER, {
    smooth: true, weight: 0, bbox: bodyBox, seed: 23, grainAlpha: 0.3,
  });

  c.save();
  c.beginPath(); bodyBuild(c); c.clip();
  // Flat side facets: a lit strip on the left and a shaded strip on the right.
  const base = c.globalAlpha;
  c.globalAlpha = base * 0.4;
  c.fillStyle = RUBBER_HI;
  c.fillRect(-half - 8, top - 4, half * 0.2 + 8, bottom - top + 10);
  c.globalAlpha = base * 0.34;
  c.fillStyle = '#D9BF97';
  c.fillRect(half - half * 0.22, top - 4, half * 0.22 + 8, bottom - top + 10);
  c.globalAlpha = base;
  // Light pencil grain across the cream rubber.
  verticalGrain(c, bodyBox, '#B99A6C', 0.2, 9.0, 24);
  verticalGrain(c, bodyBox, '#FFF8E8', 0.28, 13.0, 25);
  // Thin vertical facet edge lines on the sides.
  const facetX = half * 0.76;
  detailLine(c, (q) => { q.moveTo(-facetX, top + 6); q.lineTo(-facetX, bottom - 4); }, 1.6, INK, 0.3);
  detailLine(c, (q) => { q.moveTo(facetX, top + 6); q.lineTo(facetX, bottom - 4); }, 1.6, INK, 0.3);

  // Pink top third: a shallow wavy lower edge with crayon hatch, no blended gradient.
  const pinkBottom = top + Math.min(33, (bottom - top) * 0.32);
  const pinkBuild = (q) => {
    q.moveTo(-half - 8, top - 8);
    q.lineTo(half + 8, top - 8);
    q.lineTo(half + 8, pinkBottom + 0.4);
    q.quadraticCurveTo(half * 0.5, pinkBottom - 5.0, 0, pinkBottom + 0.6);
    q.quadraticCurveTo(-half * 0.5, pinkBottom + 5.6, -half - 8, pinkBottom + 0.2);
    q.closePath();
  };
  crayonPatch(c, pinkBuild, RUBBER_PINK, bodyBox, {
    hatch: RUBBER_PINK_LO, hatchAlpha: 0.46, hatchSpacing: 6.4, hatchSlope: -0.9,
    seed: 37, grainAlpha: 0.34,
  });
  verticalGrain(c, bodyBox, RUBBER_PINK_LO, 0.22, 9.0, 38);
  sketchStroke(c, (q) => {
    q.moveTo(-half - 8, pinkBottom + 0.2);
    q.quadraticCurveTo(-half * 0.5, pinkBottom + 5.6, 0, pinkBottom + 0.6);
    q.quadraticCurveTo(half * 0.5, pinkBottom - 5.0, half + 8, pinkBottom + 0.4);
  }, 1.8, RUBBER_PINK_LO, 0.6);

  // Wide straight horizontal teal band across the lower middle, hatched, edge to edge.
  const bandPts = wobblePts([
    [-half - 8, bandTop + 0.4], [-half * 0.3, bandTop - 0.8], [half * 0.3, bandTop + 0.8], [half + 8, bandTop - 0.4],
    [half + 8, bandTop + bandH + 0.6], [half * 0.3, bandTop + bandH - 0.6], [-half * 0.3, bandTop + bandH + 0.8], [-half - 8, bandTop + bandH - 0.6],
  ], 0.8, 43);
  const bandBuild = (q) => pathPoly(q, bandPts, true);
  crayonPatch(c, bandBuild, sleeve.mid, bodyBox, {
    hatch: sleeve.lo, hatchAlpha: 0.5, hatchSpacing: 5.8,
    seed: 43, grainAlpha: 0.34,
  });
  verticalGrain(c, bodyBox, sleeve.lo, 0.18, 10.0, 44);
  sketchStroke(c, (q) => { q.moveTo(-half - 8, bandTop + 0.4); q.quadraticCurveTo(0, bandTop + 0.4, half + 8, bandTop - 0.4); }, 2.6, INK, 0.85);
  sketchStroke(c, (q) => { q.moveTo(-half - 8, bandTop + bandH - 0.6); q.quadraticCurveTo(0, bandTop + bandH, half + 8, bandTop + bandH + 0.6); }, 2.6, INK, 0.85);
  c.restore();

  // Thick dark-brown body outline.
  sketchStroke(c, bodyBuild, OUTLINE, INK);

  // Folded corner flaps sit over the top corners of the block, like the folded corners on paper.
  moFlap(c, -1, half, top, body, detail);
  moFlap(c, 1, half, top, body, detail);

  rubberMaterialDetails(c, half, detail, opts.rubs);

  if (!p.smear) {
    face(c, p, look, detail, faceY);
    accessories(c, 'eraser', look, body, detail, time);
  }

  armTo(c, 'eraser', hands.right, 1, body, faceY, detail, gloves);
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
  c.ellipse(half * 0.5, -29.5, 4.4, 2.0, -0.5, 0, TAU);
  c.fill();
  // A few rubber crumbs in the lower corner of the block.
  c.fillStyle = '#D8BF96';
  for (let i = 0; i < 3; i++) c.fillRect(-half * 0.5 + i * 4.2, -30.6 - (i % 2) * 1.4, 1.8, 1.4);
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
  // Fit flap tips, toppers (18 above the crown) and the ground shadow inside the canvas, tight.
  const topY = kind === 'eraser' ? body.crown - 24 : body.crown - 18;
  const bottomY = 5;
  const halfW = Math.max(body.half + 8, REST_HAND[kind].x + 26);
  const height = bottomY - topY;
  const scale = Math.min((w - 6) / (halfW * 2), (h - 4) / height);
  const margin = 2.5;
  ctx.save();
  ctx.translate(w / 2, margin - topY * scale);
  ctx.scale(scale, scale);
  drawCharacter(ctx, kind, look, { expression: a.expression || 'idle', ...a }, {
    ...opts,
    detail: opts.detail || 3,
  });
  ctx.restore();
}
