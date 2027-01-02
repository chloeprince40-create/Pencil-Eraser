// character-outfits.js — gloves, boots and the extra eye styles.
import { TAU, INK, OUTLINE, DETAIL_W, PAPER, BOOT, SOLE, highlight, facet, inked, detailLine } from './character-kit.js';

/* ------------------------------------------------------------------ mittens and shoes */
// A cartoon glove: one silhouette traced round the palm, with three finger bumps, a thumb and a
// flared cuff underneath. Drawing the hand as a single closed path is what keeps the outline clean —
// a pile of separately-stroked circles reads as a fluffy blob at phone size.
// Each pose is the same palm with a different set of fingers: `top` is where the fingertips reach,
// `r` their radius and `xs` their centres. The valleys are true semicircles, so the outline scallops
// smoothly at any size instead of pinching into a cusp.
// §11 the hands are paws, not human hands: three fat rounded lobes on a wide palm, so at phone size
// they read as a cartoon glove and never as fingers.
const GLOVE_SHAPES = {
  open: { r: 5.4, xs: [-10.4, 0, 10.4], tops: [-15.6, -18.0, -16.0] },
  splay: { r: 5.0, xs: [-12.0, -4.0, 4.0, 12.0], tops: [-13.6, -16.4, -16.8, -14.0] },
  fist: { r: 5.2, xs: [-9.4, 0, 9.4], tops: [-5.4, -6.4, -5.6] },
  grip: { r: 5.2, xs: [-9.4, 0, 9.4], tops: [-6.2, -7.2, -6.4] },
  point: { r: 5.2, xs: [-9.4, 0, 9.4], tops: [-21.0, -6.4, -5.6] },
  thumb: { r: 5.2, xs: [-9.4, 0, 9.4], tops: [-5.4, -6.4, -5.6], up: true },
};
const PALM = { half: 13.0, top: -6.6, bottom: 9.0 };
const THUMB = { x: 11.2, y: 1.6, r: 4.9 };

function fingersOf(shape) {
  return shape.xs.map((x, i) => ({ x, top: shape.tops[i], r: shape.r }));
}

// Trace the hand as one closed silhouette: little-finger side, each fingertip as a real arc, a soft
// valley between neighbours, the thumb bump and the heel of the palm.
function glovePath(q, shape, fingers) {
  const f0 = fingers[0];
  const fN = fingers[fingers.length - 1];
  q.moveTo(-PALM.half, PALM.bottom - 3.6);
  q.quadraticCurveTo(-PALM.half - 1.8, f0.top + f0.r * 1.1, f0.x - f0.r, f0.top + f0.r);
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    if (i > 0) {
      const p = fingers[i - 1];
      const ex = p.x + p.r;
      const sx = f.x - f.r;
      const valley = Math.max(p.top, f.top) + Math.max(p.r, f.r) * 1.22;
      q.quadraticCurveTo((ex + sx) / 2, valley, sx, f.top + f.r);
    }
    q.arc(f.x, f.top + f.r, f.r, Math.PI, 0);
  }
  q.quadraticCurveTo(fN.x + fN.r + 1.0, fN.top + fN.r + 1.6, THUMB.x + THUMB.r * 0.5, THUMB.y - THUMB.r * 1.05);
  q.arc(THUMB.x, THUMB.y, THUMB.r, -Math.PI * 0.55, Math.PI * 0.5);
  q.quadraticCurveTo(PALM.half + 0.6, PALM.bottom - 4.6, PALM.half - 0.8, PALM.bottom - 0.6);
  q.quadraticCurveTo(0, PALM.bottom + 2.6, -PALM.half * 0.92, PALM.bottom - 1.0);
  q.closePath();
}

// §5 glove styles. Same hand underneath, so every pose still reads; only the material changes.
export const GLOVE_STYLES = Object.freeze({
  // Paper-white cartoon gloves: the hands read as stationery, never as bare skin.
  white: Object.freeze({ fill: '#FFFFFF', cuff: '#E4DACA', fold: '#EDE6DA', knit: false }),
  mitten: Object.freeze({ fill: '#E3C7AE', cuff: '#B6543F', fold: '#C9A78E', knit: true }),
  boxing: Object.freeze({ fill: '#C8453E', cuff: '#8E2B26', fold: '#A93830', knit: false }),
  magician: Object.freeze({ fill: '#F7F3E9', cuff: '#221C18', fold: '#DDD7C7', knit: false }),
  gold: Object.freeze({ fill: '#E9B84A', cuff: '#B4862A', fold: '#D2A03C', knit: false }),
});

// The glove: cuff, silhouette, then two knuckle marks and a shine. Everything else stays flat.
export function glove(c, x, y, angle, shape = 'open', detail = 3, scale = 0.88, style = 'white') {
  if (shape === 'thumb') { thumbGlove(c, x, y, angle, scale, detail, style); return; }
  if (style === 'boxing') { boxingGlove(c, x, y, angle, scale, detail); return; }
  if (style === 'mitten') { mittenGlove(c, x, y, angle, scale, detail); return; }
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  const data = GLOVE_SHAPES[shape] || GLOVE_SHAPES.open;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  drawGloveBody(c, data, st, detail, style);
  c.restore();
}

// The hand itself, in hand-local units: cuff, one traced silhouette, three creases and a shine.
function drawGloveBody(c, shape, st, detail, style = 'white') {
  const fingers = fingersOf(shape);
  // The cuff peeks out under the hand: drawn first, so the palm covers its top edge.
  inked(c, (q) => q.roundRect(-9.6, PALM.bottom - 2.6, 19.2, 8.6, 3.4), st.cuff || st.fill, OUTLINE * 0.34);
  c.beginPath();
  glovePath(c, shape, fingers);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = st.fill;
  c.fill();
  c.lineWidth = OUTLINE * 0.4;
  c.strokeStyle = INK;
  c.stroke();
  if (detail >= 2) {
    // Everything inside the hand is clipped to it: creases can never spill onto the arm.
    c.save();
    c.beginPath();
    glovePath(c, shape, fingers);
    c.clip();
    // The fingers fold into the palm: a soft half-tone, never an ink line, so the hand stays light.
    c.save();
    c.globalAlpha *= 0.55;
    const fold = st.fold || st.cuff || st.fill;
    for (let i = 1; i < fingers.length; i++) {
      const p = fingers[i - 1];
      const f = fingers[i];
      const nx = (p.x + f.x) / 2;
      const ny = Math.max(p.top, f.top) + Math.max(p.r, f.r) * 1.06;
      facet(c, (q) => q.ellipse(nx, ny, Math.min(p.r, f.r) * 0.72, Math.min(p.r, f.r) * 0.45, 0, 0, TAU), fold);
    }
    // One pad where the thumb joins, then a small shine on the back of the hand.
    facet(c, (q) => q.ellipse(PALM.half - 4.2, -1.2, 2.7, 3.6, -0.25, 0, TAU), fold);
    c.restore();
    highlight(c, -PALM.half * 0.52, -PALM.half * 0.06, PALM.half * 0.24, PALM.half * 0.34,
      st.fill === GLOVE_STYLES.gold.fill ? 0.5 : 0.32);
    if (style === 'magician') facet(c, (q) => q.arc(1.4, -2.6, 1.4, 0, TAU), '#E9B84A');
    c.restore();
  }
  if (shape.up) {
    // Thumbs up: one standing capsule on the fist's outer side, drawn over the hand so its own
    // ink edge reads as a thumb in front of the fingers.
    const tx = PALM.half - 4.6;
    inked(c, (q) => q.roundRect(tx, -20.6, 7.6, 18.0, 3.8), st.fill, OUTLINE * 0.4);
    if (detail >= 2) {
      detailLine(c, (q) => {
        q.moveTo(tx + 1.0, -6.2);
        q.lineTo(tx + 6.6, -6.2);
      }, 1.7, INK, 0.3);
      highlight(c, tx + 1.4, -18.0, 2.2, 7.2, 0.35);
    }
  }
}

// A fist with the thumb up: one extra bump above the knuckles, same cuff and outline weight.
function thumbGlove(c, x, y, angle, scale, detail, style) {
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  drawGloveBody(c, GLOVE_SHAPES.thumb, st, detail, style);
  c.restore();
}

// A wool mitten: one fat pocket, a thumb, and three knitted ribs on the cuff.
function mittenGlove(c, x, y, angle, scale, detail) {
  const st = GLOVE_STYLES.mitten;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale * 1.05, scale * 1.05);
  inked(c, (q) => {
    q.moveTo(-9, 6);
    q.quadraticCurveTo(-13, -8, -6, -14);
    q.quadraticCurveTo(0, -18, 7, -13);
    q.quadraticCurveTo(13, -8, 11, 2);
    q.quadraticCurveTo(10, 9, 2, 10);
    q.quadraticCurveTo(-6, 10, -9, 6);
    q.closePath();
  }, st.fill);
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
  c.scale(scale * 1.1, scale * 1.1);
  inked(c, (q) => {
    q.moveTo(-11, 8);
    q.quadraticCurveTo(-15, -6, -7, -15);
    q.quadraticCurveTo(2, -21, 10, -13);
    q.quadraticCurveTo(15, -6, 12, 3);
    q.quadraticCurveTo(9, 10, -1, 10);
    q.quadraticCurveTo(-8, 10, -11, 8);
    q.closePath();
  }, st.fill);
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

// Bean boot: 34 units of leather on a 5-unit sole, toe pointing `dir`. The welt, the toe cap and the
// ankle collar are flat shapes in two nearby browns, so the boot reads as leather at phone size.
export function shoe(c, x, y, dir, colour = BOOT, detail = 3, style = 'classic', time = 0) {
  if (style === 'sneakers') { sneaker(c, x, y, dir, detail); return; }
  if (style === 'galoshes') { galosh(c, x, y, dir, detail); return; }
  if (style === 'skates') { skate(c, x, y, dir, detail, time); return; }
  if (style === 'clown') { clownShoe(c, x, y, dir, detail); return; }
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  inked(c, (q) => {
    q.moveTo(-11.6, -10.8);
    q.quadraticCurveTo(-14.8, -3.4, -6.2, -1.9);
    q.lineTo(13.0, -1.9);
    q.quadraticCurveTo(19.2, -3.4, 18.2, -8.4);
    q.quadraticCurveTo(17.0, -13.0, 8.4, -12.8);
    q.lineTo(2.2, -12.4);
    q.quadraticCurveTo(-8.2, -12.6, -11.6, -10.8);
    q.closePath();
  }, colour);
  // The sole sits on the ground line and carries the whole weight of the boot.
  facet(c, (q) => q.roundRect(-12.4, -4.7, 33.0, 4.7, 2.3), SOLE);
  if (detail >= 2) {
    // Toe cap.
    facet(c, (q) => {
      q.moveTo(9.2, -2.2);
      q.quadraticCurveTo(18.8, -2.8, 18.2, -8.4);
      q.quadraticCurveTo(17.0, -12.8, 10.2, -12.6);
      q.quadraticCurveTo(13.4, -7.2, 9.2, -2.2);
      q.closePath();
    }, '#93603C');
    // Ankle collar, with the leg disappearing into it.
    facet(c, (q) => q.roundRect(-11.8, -12.2, 9.6, 4.0, 2.0), '#5E351F');
    // The welt: one light stitch line where the leather meets the sole.
    detailLine(c, (q) => {
      q.moveTo(-10.4, -4.9);
      q.lineTo(15.6, -4.9);
    }, 1.6, '#B07A4E', 0.85);
    // Two short laces on the instep.
    detailLine(c, (q) => {
      q.moveTo(2.2, -10.4);
      q.lineTo(5.4, -7.6);
      q.moveTo(4.4, -11.0);
      q.lineTo(7.6, -8.2);
    }, 1.7, '#FFF3DC', 0.9);
    highlight(c, -9.2, -10.6, 6.2, 2.4, 0.28);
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

export function starPupil(c, x, y, r) {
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
export function shades(c, gap, y, lookX, lookY, detail) {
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
export function monocle(c, gap, y, detail) {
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

