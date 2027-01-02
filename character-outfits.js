// character-outfits.js — gloves, boots and the extra eye styles.
import { TAU, INK, OUTLINE, DETAIL_W, PAPER, BOOT, SOLE, RUBBER_PINK, highlight, facet, inked, detailLine, strokePath } from './character-kit.js';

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
  white: Object.freeze({ fill: '#FDF1E2', cuff: '#F6DEC9', fold: '#F3D3BE', knit: false }),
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
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  drawMitten(c, shape, st, detail, style);
  c.restore();
}

// The sheet's hand: a cream mitten, about 20 units across, with a soft cuff at the wrist and a
// rounded thumb folded across the palm. One ink outline 3.6 units wide, one warm shade at the heel.
// Poses keep the same mitten and only change the reach: `point` lifts one finger, `splay` spreads
// two, `thumb` is the old thumbs-up and is drawn by thumbGlove.
const MITTEN_W = 3.6;
function drawMitten(c, shape, st, detail, style = 'white') {
  const fill = st.fill;
  // Reach poses put their extra fingers behind the palm so the palm outline stays clean.
  if (shape === 'point') {
    inked(c, (q) => q.roundRect(-7.6, -21.4, 6.6, 16.0, 3.3), fill, MITTEN_W);
  } else if (shape === 'splay') {
    inked(c, (q) => q.roundRect(-12.2, -17.4, 6.0, 12.0, 3.0), fill, MITTEN_W);
    inked(c, (q) => q.roundRect(6.2, -17.4, 6.0, 12.0, 3.0), fill, MITTEN_W);
  }
  // The cuff peeks out at the wrist, above the palm.
  inked(c, (q) => q.roundRect(-6.8, -13.4, 13.6, 8.2, 3.8), st.cuff || '#F3D9C7', MITTEN_W * 0.9);
  // The thumb lump sits at the inner-bottom corner, inked before the palm so they merge.
  inked(c, (q) => q.arc(5.4, 3.6, 4.3, 0, TAU), fill, MITTEN_W * 0.92);
  // The palm: one smooth egg, wider at the bottom, slightly narrower when the hand is a fist.
  const narrow = shape === 'fist' || shape === 'grip' ? 0.93 : 1;
  const palm = (q) => {
    q.moveTo(0, -8.4);
    q.bezierCurveTo(5.8 * narrow, -8.4, 9.8 * narrow, -4.8, 9.8 * narrow, 0.4);
    q.bezierCurveTo(9.8 * narrow, 5.8, 5.6, 9.0, 0.2, 9.0);
    q.bezierCurveTo(-5.8, 9.0, -10.0 * narrow, 5.6, -10.0 * narrow, 0.4);
    q.bezierCurveTo(-10.0 * narrow, -4.8, -5.8, -8.4, 0, -8.4);
    q.closePath();
  };
  inked(c, palm, fill, MITTEN_W);
  if (detail >= 2) {
    // One warm shade along the heel of the palm, clipped to the palm.
    c.save();
    c.beginPath();
    palm(c);
    c.clip();
    c.globalAlpha *= 0.85;
    facet(c, (q) => q.ellipse(-2.0, 7.8, 8.4, 3.2, 0, 0, TAU), st.fold || '#F3D9C7');
    c.restore();
    // The crease where the thumb folds into the palm.
    detailLine(c, (q) => {
      q.moveTo(2.0, 2.4);
      q.quadraticCurveTo(4.8, 3.2, 5.8, 5.8);
    }, 1.8, INK, 0.75);
    if (style === 'magician') facet(c, (q) => q.arc(1.4, -2.6, 1.4, 0, TAU), '#E9B84A');
  }
}

// A fist with the thumb up: one extra bump above the knuckles, same cuff and outline weight.
function thumbGlove(c, x, y, angle, scale, detail, style) {
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  drawMitten(c, 'grip', st, detail, style);
  // The upright thumb: one standing capsule on the outer side, drawn over the mitten.
  const tx = 8.4;
  inked(c, (q) => q.roundRect(tx, -21.0, 7.8, 17.4, 3.9), st.fill, MITTEN_W * 0.95);
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(tx + 1.0, -6.4);
      q.lineTo(tx + 6.8, -6.4);
    }, 1.8, INK, 0.4);
  }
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
// The sheet's sneaker: a chunky high-top, 39 units wide and 28 tall, with a rounded teal (or pink)
// upper, a rolled collar at the ankle, a big cream toe cap and a thick cream sole. Toe points +x
// before mirroring, so the caller passes the side as `dir` and both feet face outward.
const SNEAKER_TONES = {
  [BOOT]: { hi: '#45A2A2', lo: '#1F6C6E' },
  [RUBBER_PINK]: { hi: '#FD8A8E', lo: '#F55866' },
};
export function shoe(c, x, y, dir, colour = BOOT, detail = 3, style = 'classic', time = 0) {
  if (style === 'sneakers') { sneaker(c, x, y, dir, detail); return; }
  if (style === 'galoshes') { galosh(c, x, y, dir, detail); return; }
  if (style === 'skates') { skate(c, x, y, dir, detail, time); return; }
  if (style === 'clown') { clownShoe(c, x, y, dir, detail); return; }
  const tone = SNEAKER_TONES[colour] || { hi: colour, lo: colour };
  c.save();
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);

  // 1. The upper: one rounded wedge from the heel up to the ankle and down to the toe.
  const upper = (q) => {
    q.moveTo(-15.6, -4.4);
    q.lineTo(-15.8, -15.0);
    q.quadraticCurveTo(-15.8, -22.4, -8.4, -22.6);
    q.lineTo(-3.0, -22.6);
    q.quadraticCurveTo(6.4, -22.6, 14.6, -17.2);
    q.quadraticCurveTo(21.4, -13.2, 23.0, -7.6);
    q.lineTo(23.2, -4.4);
    q.closePath();
  };
  inked(c, upper, colour, 3.6);
  c.save();
  c.beginPath();
  upper(c);
  c.clip();
  // Light on the instep, shade down the heel.
  facet(c, (q) => q.ellipse(6.0, -16.4, 9.0, 4.6, -0.35, 0, TAU), tone.hi);
  facet(c, (q) => q.rect(-17, -24, 7.5, 22), tone.lo);
  c.restore();
  strokePath(c, upper, 3.6);

  // 2. The rolled collar around the ankle.
  inked(c, (q) => q.roundRect(-14.2, -26.8, 14.6, 10.0, 5.0), tone.hi, 3.6);
  if (detail >= 2) {
    detailLine(c, (q) => {
      q.moveTo(-11.2, -22.4);
      q.quadraticCurveTo(-7.0, -20.6, -2.8, -22.2);
    }, 1.8, INK, 0.4);
  }

  // 3. The big cream toe cap over the front of the upper.
  const toe = (q) => {
    q.moveTo(0.8, -4.4);
    q.quadraticCurveTo(1.0, -12.4, 8.0, -16.2);
    q.quadraticCurveTo(16.6, -19.4, 21.8, -12.8);
    q.quadraticCurveTo(24.2, -8.8, 23.2, -4.4);
    q.closePath();
  };
  inked(c, toe, SOLE, 3.6);
  if (detail >= 2) {
    c.save();
    c.beginPath();
    toe(c);
    c.clip();
    facet(c, (q) => q.ellipse(9.6, -14.6, 5.4, 2.2, -0.45, 0, TAU), '#FFF8EE');
    facet(c, (q) => q.ellipse(18.4, -6.6, 4.6, 2.8, 0.2, 0, TAU), '#F4DCC6');
    c.restore();
  }

  // 4. The thick cream sole, drawn last so it runs in front of the upper and the toe cap.
  inked(c, (q) => q.roundRect(-16.8, -5.6, 41.4, 5.6, 2.8), SOLE, 3.6);
  if (detail >= 2) {
    facet(c, (q) => q.roundRect(-14.4, -2.6, 36.0, 2.2, 1.1), '#F0D6C0');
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
