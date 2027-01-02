// character-outfits.js — gloves, boots and the extra eye styles.
import { TAU, INK, OUTLINE, DETAIL_W, PAPER, BOOT, SOLE, MITTEN, MITTEN_CUFF, MITTEN_FOLD, TEAL, highlight, facet, inked, detailLine, strokePath } from './character-kit.js';

/* ------------------------------------------------------------------ mittens and shoes */
// The sheet's glove: one fat rounded pocket, a chunky thumb and a turned-back cuff. White, with the
// cuff a shade warmer, and a single crease where the thumb folds in. No fingers — the leads are
// stationery, and fingers read as a person in a costume.
const PALM = { half: 13.6, bottom: 11.0 };
const GLOVE_SHAPES = {
  open: { dome: -14.0, w: 12.8, thumb: 1.0 },
  splay: { dome: -12.2, w: 14.0, thumb: 1.1 },
  fist: { dome: -6.0, w: 13.6, thumb: 0.92 },
  grip: { dome: -6.8, w: 13.6, thumb: 0.92 },
  point: { dome: -17.2, w: 8.6, thumb: 0.82 },
  thumb: { dome: -6.2, w: 13.6, thumb: 1.3 },
};

// One closed silhouette: up the little-finger side, a broad dome over the top, down the far side,
// round the thumb and along the heel. Curves only, so no pose can pinch.
function glovePath(q, shape) {
  const w = shape.w;
  const dome = shape.dome;
  q.moveTo(-PALM.half * 0.88, PALM.bottom);
  q.quadraticCurveTo(-PALM.half * 1.04, 1.0, -PALM.half * 0.96, -4.0);
  q.quadraticCurveTo(-w * 0.92, dome * 0.72, -w * 0.5, dome + 1.4);
  q.quadraticCurveTo(0, dome - 2.6, w * 0.5, dome + 1.4);
  q.quadraticCurveTo(w * 0.92, dome * 0.72, PALM.half * 0.94, -4.0);
  // The thumb: one bump on the far side, wider on the thumbs-up pose.
  const t = shape.thumb;
  q.quadraticCurveTo(PALM.half * (1.02 + 0.18 * t), 3.0 * t, PALM.half * 0.9, 6.0 * t);
  q.quadraticCurveTo(PALM.half * 0.72, PALM.bottom - 0.6, PALM.half * 0.1, PALM.bottom + 0.4);
  q.quadraticCurveTo(-PALM.half * 0.5, PALM.bottom + 1.8, -PALM.half * 0.88, PALM.bottom);
  q.closePath();
}

// §5 glove styles. Same hand underneath, so every pose still reads; only the material changes.
export const GLOVE_STYLES = Object.freeze({
  white: Object.freeze({ fill: MITTEN, cuff: MITTEN_CUFF, fold: MITTEN_FOLD, knit: false }),
  mitten: Object.freeze({ fill: '#E3C7AE', cuff: '#B6543F', fold: '#C9A78E', knit: true }),
  boxing: Object.freeze({ fill: '#C8453E', cuff: '#8E2B26', fold: '#A93830', knit: false }),
  magician: Object.freeze({ fill: '#F7F3E9', cuff: '#221C18', fold: '#DDD7C7', knit: false }),
  gold: Object.freeze({ fill: '#E9B84A', cuff: '#B4862A', fold: '#D2A03C', knit: false }),
});

export function glove(c, x, y, angle, shape = 'open', detail = 3, scale = 0.88, style = 'white') {
  if (style === 'boxing') { boxingGlove(c, x, y, angle, scale, detail); return; }
  if (style === 'mitten') { mittenGlove(c, x, y, angle, scale, detail); return; }
  const st = GLOVE_STYLES[style] || GLOVE_STYLES.white;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  drawGloveBody(c, GLOVE_SHAPES[shape] || GLOVE_SHAPES.open, st, detail, style);
  c.restore();
}

// The hand in hand-local units: cuff behind, one silhouette, a thumb crease and a shine.
function drawGloveBody(c, shape, st, detail, style = 'white') {
  // The cuff peeks out under the pocket: drawn first, so the hand covers its top edge.
  inked(c, (q) => q.roundRect(-8.2, PALM.bottom - 2.2, 16.4, 5.6, 2.8), st.cuff || st.fill, OUTLINE * 0.3);
  c.beginPath();
  glovePath(c, shape);
  c.closePath();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = st.fill;
  c.fill();
  c.lineWidth = OUTLINE * 0.42;
  c.strokeStyle = INK;
  c.stroke();
  if (detail >= 2) {
    c.save();
    c.beginPath();
    glovePath(c, shape);
    c.clip();
    // One crease where the thumb folds into the pocket.
    detailLine(c, (q) => {
      q.moveTo(PALM.half * 0.5, 0.5);
      q.quadraticCurveTo(PALM.half * 0.86, 3.4, PALM.half * 0.62, 7.2);
    }, 1.9, INK, 0.22);
    highlight(c, -PALM.half * 0.52, -5.0, PALM.half * 0.3, PALM.half * 0.42, 0.4);
    if (style === 'magician') facet(c, (q) => q.arc(1.4, -2.6, 1.4, 0, TAU), '#E9B84A');
    c.restore();
  }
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

// The sheet's sneaker: a chunky teal upper, a thick cream sole that wraps up round the toe, a cream
// ankle collar and one cream side stripe. 36 units long, 18 tall, toe pointing `dir`.
export function shoe(c, x, y, dir, colour = TEAL, detail = 3, style = 'classic', time = 0, scale = 1) {
  if (style === 'sneakers') { sneaker(c, x, y, dir, detail); return; }
  if (style === 'galoshes') { galosh(c, x, y, dir, detail); return; }
  if (style === 'skates') { skate(c, x, y, dir, detail, time); return; }
  if (style === 'clown') { clownShoe(c, x, y, dir, detail); return; }
  const upper = (q) => {
    q.moveTo(-15.0, -7.6);
    q.quadraticCurveTo(-16.6, -19.0, -12.4, -21.2);
    q.quadraticCurveTo(-8.4, -23.2, -2.6, -22.0);
    q.quadraticCurveTo(3.0, -20.6, 8.0, -17.0);
    q.quadraticCurveTo(13.0, -13.4, 16.4, -11.6);
    q.quadraticCurveTo(19.4, -9.8, 18.0, -7.0);
    q.closePath();
  };
  const sole = (q) => {
    q.moveTo(-16.8, -8.4);
    q.quadraticCurveTo(-20.0, -3.6, -16.2, -1.4);
    q.quadraticCurveTo(0, 0.8, 17.2, -1.6);
    q.quadraticCurveTo(20.4, -3.6, 18.2, -8.2);
    q.closePath();
  };
  c.save();
  c.translate(x, y);
  c.scale((dir < 0 ? -1 : 1) * scale, scale);
  inked(c, upper, colour, OUTLINE * 0.72);
  if (detail >= 2) {
    c.save();
    c.beginPath();
    upper(c);
    c.clip();
    facet(c, (q) => {
      q.moveTo(-15, -21);
      q.lineTo(-2, -21.6);
      q.lineTo(8, -17.4);
      q.lineTo(-15, -13.0);
      q.closePath();
    }, 'rgba(255,255,255,0.16)');
    facet(c, (q) => {
      q.moveTo(-15, -9);
      q.lineTo(18, -9);
      q.lineTo(18, -7);
      q.lineTo(-15, -7);
      q.closePath();
    }, 'rgba(0,0,0,0.12)');
    c.restore();
  }
  // The white toe box: the sheet's shoes are white at the front and coloured at the ankle.
  facet(c, (q) => {
    q.moveTo(6.0, -7.2);
    q.quadraticCurveTo(13.0, -13.4, 16.4, -11.6);
    q.quadraticCurveTo(19.4, -9.8, 18.0, -7.0);
    q.closePath();
  }, '#FFFCF4');
  detailLine(c, (q) => {
    q.moveTo(6.0, -7.2);
    q.quadraticCurveTo(12.0, -12.0, 16.4, -11.6);
  }, 1.9, INK, 0.75);
  inked(c, sole, '#FFFCF4', OUTLINE * 0.72);
  if (detail >= 2) {
    // The ankle pad, one side stripe and one lace.
    facet(c, (q) => {
      q.moveTo(-13.6, -17.6);
      q.quadraticCurveTo(-12.0, -23.4, -5.6, -22.6);
      q.quadraticCurveTo(-2.6, -22.2, -1.4, -20.0);
      q.quadraticCurveTo(-7.6, -15.8, -13.6, -17.6);
      q.closePath();
    }, '#FFFCF4');
    detailLine(c, (q) => {
      q.moveTo(-13.6, -17.6);
      q.quadraticCurveTo(-7.6, -15.8, -1.4, -20.0);
    }, 1.7, INK, 0.55);
    detailLine(c, (q) => {
      q.moveTo(-8.0, -13.4);
      q.quadraticCurveTo(0.6, -15.2, 6.0, -11.0);
    }, 2.4, 'rgba(255,255,255,0.55)', 0.9);
    detailLine(c, (q) => {
      q.moveTo(-5.0, -20.0);
      q.lineTo(-1.0, -18.6);
    }, 1.7, INK, 0.5);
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

