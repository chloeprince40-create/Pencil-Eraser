// characters.js — the two mascots of Ink & Rubber, drawn in a single hand-printed stationery style.
//
// Art direction (the game's signature look):
//   • everything is drawn as if pressed with a rubber stamp and hand-coloured: one heavy ink outline,
//     flat colour blocks, a paper-cream highlight and a hatched shadow, never soft airbrushes;
//   • the cast is made only of stationery: a hexagonal pencil with a washi sash and paper-clip arms,
//     and a block eraser with a paper sleeve. No costumes, no animal ears, no wet gloss;
//   • faces are built from solid ink ovals, a heavy upper lid and small line brows, so they read as
//     friendly print characters from across a room instead of wide-eyed dolls.
//
// The module is pure canvas 2D (no DOM), so the TV, the phones and the preview renderer in
// scripts/preview-characters.mjs all draw the exact same characters.
//
// Local coordinate system for every character: feet on y = 0, up is negative y, x = 0 is the centre.

export const INK = '#1D1619';
export const PAPER = '#F5E7C9';
export const PAPER_HI = '#FFF8E6';

// Hex-barrel finishes. hi/mid/lo are the printed colour blocks, line is the facet shadow.
export const PENCIL_FINISH = {
  honey: { hi: '#FBE6B4', mid: '#E3A83B', lo: '#A96D20', line: '#6B4310' },
  vermilion: { hi: '#F7BCA9', mid: '#D84B34', lo: '#94301F', line: '#5C1B10' },
  pine: { hi: '#BED6B6', mid: '#4E7F58', lo: '#2C5136', line: '#17301F' },
  midnight: { hi: '#AFBEDA', mid: '#3A4E77', lo: '#22304C', line: '#111A2B' },
  ebony: { hi: '#84787E', mid: '#3B3138', lo: '#221C21', line: '#100C0F' },
  cedar: { hi: '#F3DCC0', mid: '#C89A6B', lo: '#8E6238', line: '#553517' },
  cobalt: { hi: '#B4CFEA', mid: '#2F63A8', lo: '#1B3E70', line: '#0E2647' },
  burgundy: { hi: '#DCAFB4', mid: '#8C2F45', lo: '#5A1B2B', line: '#34101A' },
};

// Eraser sleeves: slab colour plus the printed paper band that wraps it.
export const ERASER_SLEEVE = {
  pearl: { hi: '#FFFBF0', mid: '#F0E2CE', lo: '#CDB99C', band: '#E3A83B', bandLo: '#A96D20' },
  vinyl: { hi: '#FFFFFF', mid: '#EDEDF1', lo: '#BFC2CE', band: '#2E7A76', bandLo: '#1B4E4B' },
  monolith: { hi: '#6B6772', mid: '#3A3740', lo: '#211F28', band: '#C4362F', bandLo: '#8E1F1B' },
  sage: { hi: '#DDEBD2', mid: '#9DBC85', lo: '#6B8A5A', band: '#F0E2CE', bandLo: '#B79C74' },
  cream: { hi: '#FFF6E0', mid: '#EFDDB8', lo: '#C9AE83', band: '#D84B34', bandLo: '#94301F' },
  charcoal: { hi: '#7C7570', mid: '#4A4542', lo: '#2B2725', band: '#E3A83B', bandLo: '#A96D20' },
  kraft: { hi: '#DCC49C', mid: '#B99164', lo: '#8A6439', band: '#2E7A76', bandLo: '#1B4E4B' },
};

const LEAD_COLOUR = { HB: '#4A4048', '2B': '#2A2430', '4H': '#7C7484', '6B': '#141019' };
const INK_COLOUR = {
  graphite: '#2E2733', blue: '#26478C', red: '#A5301F', green: '#2A6B48', violet: '#5B3A87', sepia: '#6A4526',
};
const CAP_COLOUR = {
  none: null,
  brass: { hi: '#FFE6A6', mid: '#D6A13F', lo: '#8F6720' },
  pinkCap: { hi: '#FFE1EA', mid: '#E890A8', lo: '#B25C74' },
  whiteCap: { hi: '#FFFFFF', mid: '#E8E5DC', lo: '#B7B2A6' },
  cork: { hi: '#E4C89C', mid: '#C09A62', lo: '#8A6A38' },
  gunmetal: { hi: '#9AA0A8', mid: '#5A6068', lo: '#33373C' },
};

/* ------------------------------------------------------------------ helpers */

const TAU = Math.PI * 2;

function inkPen(c, w = 3) {
  c.strokeStyle = INK;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
}

// Fill a path with a flat colour and a matching ink outline. `hatch` adds the stamped shadow lines
// that give the whole cast its printed, slightly imperfect feel.
function inked(c, path, fill, lineWidth = 3) {
  c.beginPath();
  path(c);
  c.fillStyle = fill;
  c.fill();
  inkPen(c, lineWidth);
  c.stroke();
}

function roundedBox(c, x, y, w, h, r) {
  c.roundRect(x, y, w, h, r);
}

// Diagonal hatching, clipped to the given rectangle. Used for the shaded side of every part.
function hatch(c, x, y, w, h, colour = 'rgba(29,22,25,.22)', step = 6, weight = 1.4) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.strokeStyle = colour;
  c.lineWidth = weight;
  c.lineCap = 'butt';
  for (let i = -h; i < w + h; i += step) {
    c.beginPath();
    c.moveTo(x + i, y + h);
    c.lineTo(x + i + h, y);
    c.stroke();
  }
  c.restore();
}

// A soft cream highlight along the lit edge of a part.
function gloss(c, x, y, w, h, alpha = 0.55) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = `rgba(255,248,230,${alpha})`;
  c.fillRect(x, y, w * 0.42, h);
  c.restore();
}

function patternOn(c, name, x, y, w, h, colour = 'rgba(29,22,25,.34)') {
  if (!name || name === 'none') return;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.strokeStyle = colour;
  c.fillStyle = colour;
  c.lineWidth = 2;
  if (name === 'stripes') {
    for (let i = -h; i < w + h; i += 11) {
      c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + h * 0.6, y); c.stroke();
    }
  } else if (name === 'dots') {
    for (let r = 0, yy = y + 6; yy < y + h; yy += 11, r++) {
      for (let xx = x + (r % 2 ? 5 : 10); xx < x + w; xx += 11) {
        c.beginPath(); c.arc(xx, yy, 1.9, 0, TAU); c.fill();
      }
    }
  } else if (name === 'checks') {
    c.fillStyle = 'rgba(29,22,25,.14)';
    for (let r = 0, yy = y; yy < y + h; yy += 9, r++) {
      for (let k = 0, xx = x; xx < x + w; xx += 9, k++) if ((r + k) % 2) c.fillRect(xx, yy, 9, 9);
    }
  } else if (name === 'zigzag') {
    for (let yy = y + 4; yy < y + h; yy += 12) {
      c.beginPath();
      for (let k = 0, xx = x; xx <= x + w; xx += 5, k++) c.lineTo(xx, yy + (k % 2 ? 3 : -3));
      c.stroke();
    }
  } else if (name === 'marble') {
    c.lineWidth = 1.8;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      c.moveTo(x, y + h * (0.12 + k * 0.2));
      c.bezierCurveTo(x + w * 0.3, y + h * (0.02 + k * 0.2), x + w * 0.6, y + h * (0.3 + k * 0.16), x + w, y + h * (0.14 + k * 0.2));
      c.stroke();
    }
  } else if (name === 'blueprint') {
    c.lineWidth = 1.2;
    for (let yy = y; yy < y + h; yy += 8) { c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); }
    for (let xx = x; xx < x + w; xx += 8) { c.beginPath(); c.moveTo(xx, y); c.lineTo(xx, y + h); c.stroke(); }
  }
  c.restore();
}

/* ------------------------------------------------------------------ face */

// One printed eye: a solid ink oval with a heavy upper lid and one square cream catch-light.
// `mode` moves between the expressions the animator asks for.
function eye(c, x, y, w, h, mode, blink, look, dy = 0) {
  const ey = y + dy;
  if (blink || mode === 'hurt') {
    c.beginPath();
    c.moveTo(x - w, ey + 1);
    c.quadraticCurveTo(x, ey + h * (mode === 'hurt' ? -0.35 : 0.5), x + w, ey + 1);
    inkPen(c, 2.6);
    c.stroke();
    return;
  }
  if (mode === 'cheer' || mode === 'happy') {
    c.beginPath();
    c.moveTo(x - w, ey + h * 0.24);
    c.quadraticCurveTo(x, ey - h * 0.8, x + w, ey + h * 0.24);
    inkPen(c, 3);
    c.stroke();
    return;
  }
  const wide = mode === 'startled' ? 1.16 : mode === 'frustrated' ? 0.92 : 1;
  const tall = mode === 'frustrated' ? 0.72 : mode === 'startled' ? 1.2 : 1;
  const ex = x + look * w * 0.32;
  c.beginPath();
  c.ellipse(ex, ey, w * wide, h * tall, 0, 0, TAU);
  c.fillStyle = INK;
  c.fill();
  // Cream catch-light, deliberately square: a printed highlight, not a glossy anime glint.
  c.fillStyle = PAPER_HI;
  c.fillRect(ex - w * 0.34, ey - h * tall * 0.5, Math.max(1.6, w * 0.36), Math.max(1.6, h * 0.34));
  // Heavy upper lid: the single line that gives the whole cast its sleepy, friendly look.
  const lidLift = mode === 'startled' ? 1.24 : mode === 'frustrated' ? 0.95 : 1.14;
  c.beginPath();
  c.moveTo(x - w * 1.08, ey - h * 0.72);
  c.quadraticCurveTo(x, ey - h * lidLift, x + w * 1.08, ey - h * 0.72);
  inkPen(c, 2.4);
  c.stroke();
}

function brow(c, x, y, w, tilt, weight = 2.6) {
  c.beginPath();
  c.moveTo(x - w, y + tilt);
  c.quadraticCurveTo(x, y - 2.2 + tilt * 0.4, x + w, y - tilt);
  inkPen(c, weight);
  c.stroke();
}

// Every expression is a tilt, a lid and a mouth — no new geometry, so the cast stays on-model.
function browTiltFor(mode) {
  switch (mode) {
    case 'focus': return 2.2;
    case 'cheer': return -2.6;
    case 'happy': return -2.2;
    case 'startled': return -3.4;
    case 'frustrated': return 3.6;
    case 'confused': return 1.4;
    case 'hurt': return 2.8;
    case 'curious': return 0.5;
    case 'eager': return -1.4;
    default: return -0.6;
  }
}

// A small mouth. `mode` is the animator expression; the neutral shape is a single short curve.
function mouth(c, x, y, s, mode) {
  inkPen(c, 2.6);
  if (mode === 'cheer') {
    c.beginPath();
    c.moveTo(x - s, y);
    c.quadraticCurveTo(x, y + s * 1.5, x + s, y);
    c.closePath();
    c.fillStyle = INK;
    c.fill();
    c.stroke();
    return;
  }
  if (mode === 'startled') {
    c.beginPath();
    c.ellipse(x, y + s * 0.2, s * 0.5, s * 0.62, 0, 0, TAU);
    c.fillStyle = INK;
    c.fill();
    return;
  }
  c.beginPath();
  if (mode === 'focus') {
    c.moveTo(x - s * 0.7, y);
    c.lineTo(x + s * 0.7, y);
  } else if (mode === 'frustrated') {
    c.moveTo(x - s * 0.8, y + s * 0.18);
    c.quadraticCurveTo(x, y - s * 0.3, x + s * 0.8, y + s * 0.18);
  } else if (mode === 'hurt') {
    c.moveTo(x - s * 0.7, y + s * 0.25);
    c.quadraticCurveTo(x, y - s * 0.55, x + s * 0.7, y + s * 0.25);
  } else if (mode === 'confused') {
    c.moveTo(x - s * 0.8, y);
    c.quadraticCurveTo(x - s * 0.3, y - s * 0.55, x, y);
    c.quadraticCurveTo(x + s * 0.3, y + s * 0.55, x + s * 0.8, y);
  } else if (mode === 'curious' || mode === 'happy') {
    c.moveTo(x - s * 0.75, y - s * 0.05);
    c.quadraticCurveTo(x, y + s * 1.15, x + s * 0.75, y - s * 0.05);
  } else if (mode === 'eager') {
    c.moveTo(x - s, y - s * 0.15);
    c.quadraticCurveTo(x, y + s, x + s, y - s * 0.15);
  } else {
    c.moveTo(x - s * 0.8, y - s * 0.1);
    c.quadraticCurveTo(x, y + s * 0.75, x + s * 0.8, y - s * 0.1);
  }
  c.stroke();
}

/* ------------------------------------------------------------------ limbs */

// Paper-clip arm: a bent wire with a folded paper mitt. `phase` swings it; `lift` raises it;
// a high lift opens the fingers (wave / cheer), a scribble pose pinches them around a stroke.
function paperArm(c, shoulderX, shoulderY, dir, len, phase, lift, colour = PAPER_HI) {
  const swing = Math.sin(phase) * 0.35;
  const hx = shoulderX + dir * (len * 0.62 + Math.sin(phase) * len * 0.08);
  const hy = shoulderY + len * 0.52 + Math.cos(phase) * len * 0.16 - lift * len * 0.7;
  c.beginPath();
  c.moveTo(shoulderX, shoulderY);
  c.quadraticCurveTo(shoulderX + dir * len * 0.5, shoulderY + len * 0.28 + swing * len, hx, hy);
  inkPen(c, 4.2);
  c.stroke();
  c.beginPath();
  c.moveTo(shoulderX, shoulderY);
  c.quadraticCurveTo(shoulderX + dir * len * 0.5, shoulderY + len * 0.28 + swing * len, hx, hy);
  c.strokeStyle = 'rgba(255,248,230,.5)';
  c.lineWidth = 1.2;
  c.stroke();
  c.save();
  c.translate(hx, hy);
  c.rotate(dir * (0.2 + swing * 0.6 + lift * 0.25));
  const open = Math.min(1, lift);
  inked(c, (p) => roundedBox(p, -8, -7.5, 16, 15, 4.5), colour, 2.6);
  c.beginPath();
  c.moveTo(-5, -2.5); c.lineTo(5, -2.5);
  inkPen(c, 1.6);
  c.stroke();
  // Thumb and two fingers: they open on a wave and pinch on a scribble.
  c.beginPath();
  c.arc(dir * (5.5 + open * 1.4), 3.5, 2.6, -0.6, 1.9);
  inkPen(c, 1.4);
  c.stroke();
  c.beginPath();
  c.moveTo(-3, 6); c.quadraticCurveTo(-1, 9 + open * 4, 2, 7 + open * 2);
  c.moveTo(3, 6); c.quadraticCurveTo(5, 9 + open * 3, 7, 6);
  inkPen(c, 1.5);
  c.stroke();
  c.restore();
}

// Rubber-block shoe with a printed tread. `lift` raises it during the step.
function shoe(c, x, y, dir, lift, colour) {
  c.save();
  c.translate(x, y - lift);
  c.rotate(dir * lift * 0.02);
  inked(c, (p) => roundedBox(p, -11, -9, 22, 10, 3.4), colour, 2.6);
  c.beginPath();
  c.moveTo(-7, -2); c.lineTo(-2, -2);
  c.moveTo(2, -2); c.lineTo(7, -2);
  inkPen(c, 1.4);
  c.stroke();
  c.restore();
}

// A springy wire leg, so the mascots stand like characters instead of sitting like objects.
function wireLeg(c, hipX, hipY, footX, bend, lift) {
  const fy = -6 - lift;
  c.beginPath();
  c.moveTo(hipX, hipY);
  c.quadraticCurveTo(hipX + bend * 0.4, hipY + 10, footX, fy);
  inkPen(c, 3.6);
  c.stroke();
  c.beginPath();
  c.moveTo(hipX, hipY);
  c.quadraticCurveTo(hipX + bend * 0.4, hipY + 10, footX, fy);
  c.strokeStyle = 'rgba(255,248,230,.45)';
  c.lineWidth = 1.2;
  c.stroke();
}

/* ------------------------------------------------------------------ pencil */

const PENCIL_HALF = 23;
const PENCIL_TOP = -196;
const PENCIL_BOTTOM = -44;

// How a model changes the drawing beyond its colour layers (see MODELS in protocol.js).
const MODEL_FX = {
  pencil: {
    mech: { clicker: true },
    carpenter: { flat: true, width: 1.16 },
    colour: { pigment: true },
    charcoal: { dust: true, matte: true },
    redEditor: { editor: true },
    artist: { slim: 0.92, sheen: true },
    gold: { sheen: true, engraved: true },
  },
  eraser: {
    vinyl: { bevel: true, squeak: true },
    kneaded: { blob: true, matte: true },
    charcoal: { matte: true, cloth: true },
    chalk: { dust: true, felt: true, flat: 1.1, height: 0.84 },
    ink: { matte: true, notch: true, collar: true },
  },
};

export function drawPencil(c, look, a = {}, opts = {}) {
  const f = PENCIL_FINISH[look.finish] || PENCIL_FINISH.honey;
  const mode = a.expression || 'idle';
  const walk = a.walk || 0;
  const tool = a.tool || 0;
  const lean = a.lean || 0;
  const cheer = a.cheer || 0;
  const look2 = a.look || 0;
  const blink = !!a.blinking;
  const h = opts.height || 1;         // 1 = full pencil
  const bottom = PENCIL_BOTTOM;
  const top = bottom - (PENCIL_BOTTOM - PENCIL_TOP) * h;
  const mfx = (MODEL_FX.pencil[look.model] || {});
  const narrow = (0.72 + 0.28 * h) * (mfx.width || 1) * (mfx.slim || 1);   // shorter pencils are a little slimmer
  const faceY = top + 46;

  // Pose channels from the animator (animation-manager.js): squash and stretch, breath, tilt,
  // landing recoil and the sideways slide of a scrub. The pencil is rigid, so its squash is small
  // and its tilt does the acting.
  const sq = a.squash || 0, st = a.stretch || 0, breath = a.breath || 0;
  const press = a.press || 0;
  const sx = 1 + st * 0.42 - sq * 0.22 + breath * 0.006 + press * 0.05;
  const sy = 1 - sq * 0.30 + st * 0.5 - breath * 0.006 - press * 0.04;
  c.save();
  if (a.opacity !== undefined && a.opacity < 1) c.globalAlpha *= Math.max(0, a.opacity);
  c.rotate(a.tilt || 0);
  c.translate((a.slide || 0) * 6, 0);
  c.scale(narrow * sx, sy);
  c.rotate(lean * 0.6);

  // Sash tail behind the body: it trails opposite to travel and flutters all the time.
  const tail = Math.sin((opts.time || 0) * 3.4) * 0.18;
  c.save();
  c.translate(-PENCIL_HALF + 2, faceY + 62);
  c.rotate(-0.5 + tail + lean * -2);
  inked(c, (p) => {
    p.moveTo(0, 0);
    p.bezierCurveTo(-16, 6, -26, 20, -22, 34);
    p.bezierCurveTo(-14, 26, -6, 18, 2, 12);
    p.closePath();
  }, f.mid, 2.4);
  c.restore();

  // Back arm.
  paperArm(c, -PENCIL_HALF + 4, faceY + 52, -1, 30, walk + Math.PI, 0.1 + cheer * 0.5, PAPER);

  // Legs and rubber shoes. The gait has four beats (plant, roll, lift, swing), not two.
  const stepPhase = a.stepPhase !== undefined ? a.stepPhase : walk;
  const step = Math.sin(stepPhase) * 4;
  const liftL = Math.max(0, step) * 0.85, liftR = Math.max(0, -step) * 0.85;
  const swing = Math.cos(stepPhase) * 1.6;
  wireLeg(c, -10, bottom + 22, -14 - step * 0.4 - swing * 0.3, -5, liftL);
  wireLeg(c, 10, bottom + 22, 14 - step * 0.4 + swing * 0.3, 5, liftR);
  shoe(c, -14 - step * 0.4 - swing * 0.3, 0, -1, liftL, f.lo);
  shoe(c, 14 - step * 0.4 + swing * 0.3, 0, 1, liftR, f.lo);

  // Barrel.
  const bw = PENCIL_HALF * 2;
  const bh = bottom - top;
  const radius = look.barrel === 'round' ? 16 : look.barrel === 'hex' ? 5 : look.barrel === 'tri' ? 3 : 8;
  c.beginPath();
  c.roundRect(-PENCIL_HALF, top, bw, bh, radius);
  const grad = c.createLinearGradient(-PENCIL_HALF, 0, PENCIL_HALF, 0);
  grad.addColorStop(0, f.mid);
  grad.addColorStop(0.34, f.hi);
  grad.addColorStop(0.72, f.mid);
  grad.addColorStop(1, f.lo);
  c.fillStyle = grad;
  c.fill();

  c.save();
  c.beginPath();
  c.roundRect(-PENCIL_HALF, top, bw, bh, radius);
  c.clip();
  // Printed facets: flat vertical bands, then the hatch on the shadow side.
  if (look.barrel === 'hex' || look.barrel === 'tri') {
    const edges = look.barrel === 'hex' ? [-26, -16, -6, 8, 18, 26] : [-26, -6, 10, 26];
    for (let i = 0; i < edges.length - 1; i++) {
      c.fillStyle = i % 2 ? 'rgba(29,22,25,.10)' : 'rgba(255,248,230,.14)';
      c.fillRect(edges[i], top, edges[i + 1] - edges[i], bh);
    }
    inkPen(c, 1.2);
    c.strokeStyle = 'rgba(29,22,25,.28)';
    for (const x of edges.slice(1, -1)) { c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + bh); c.stroke(); }
  } else if (look.barrel === 'fluted') {
    for (let x = -PENCIL_HALF; x <= PENCIL_HALF; x += 7) {
      c.fillStyle = 'rgba(29,22,25,.10)';
      c.fillRect(x, top, 2.6, bh);
      c.fillStyle = 'rgba(255,248,230,.16)';
      c.fillRect(x + 3, top, 1.6, bh);
    }
  }
  patternOn(c, look.pattern, -PENCIL_HALF, top, bw, bh);
  gloss(c, -PENCIL_HALF, top, bw * 0.4, bh, 0.34);
  hatch(c, PENCIL_HALF - 13, top, 13, bh, 'rgba(29,22,25,.20)', 7, 1.5);
  // Grade stamp printed low on the barrel.
  c.save();
  c.translate(0, bottom - 26);
  c.fillStyle = 'rgba(29,22,25,.55)';
  c.font = 'bold 11px "Courier Prime", monospace';
  c.textAlign = 'center';
  c.fillText(look.grade, 0, 4);
  c.restore();
  // Bite marks taken out of the edge of the barrel.
  if (look.bite !== 'none') {
    const bites = look.bite === 'chewed' ? 4 : 2;
    for (let i = 0; i < bites; i++) {
      const by = top + 58 + i * 22 + (look.bite === 'chewed' ? 3 : 8);
      const bx = i % 2 ? PENCIL_HALF - 1 : -PENCIL_HALF + 1;
      c.beginPath();
      c.arc(bx, by, 6.5, 0, TAU);
      c.fillStyle = PAPER;
      c.fill();
      inkPen(c, 2);
      c.stroke();
    }
  }
  // Washi wrap with a printed repeat.
  if (look.wrap === 'washi' || look.wrap === 'band' || look.wrap === 'tape' || look.wrap === 'label') {
    const wy = faceY + 52, wh = look.wrap === 'band' ? 8 : 20;
    if (look.wrap === 'label') {
      c.fillStyle = PAPER_HI;
      c.fillRect(-PENCIL_HALF, wy, bw, 26);
      inkPen(c, 1.6);
      c.strokeRect(-PENCIL_HALF, wy, bw, 26);
      c.fillStyle = 'rgba(29,22,25,.4)';
      c.fillRect(-16, wy + 7, 32, 2);
      c.fillRect(-16, wy + 13, 24, 2);
      c.fillRect(-16, wy + 19, 28, 2);
    } else if (look.wrap === 'tape') {
      c.fillStyle = 'rgba(216,75,52,.75)';
      c.fillRect(-PENCIL_HALF, wy, bw, wh);
      patternOn(c, 'stripes', -PENCIL_HALF, wy, bw, wh, 'rgba(255,248,230,.6)');
    } else {
      c.fillStyle = look.wrap === 'washi' ? '#2E7A76' : 'rgba(29,22,25,.55)';
      c.fillRect(-PENCIL_HALF, wy, bw, wh);
      if (look.wrap === 'washi') patternOn(c, 'dots', -PENCIL_HALF, wy, bw, wh, 'rgba(255,248,230,.8)');
    }
  }
  c.restore();

  // Ink outline of the barrel, drawn after the clip so the bites keep their own line.
  c.beginPath();
  c.roundRect(-PENCIL_HALF, top, bw, bh, radius);
  inkPen(c, 3.4);
  c.stroke();

  // Ferrule and the little rubber end that the pencil stands on.
  const ferY = bottom + 2;
  const fg = c.createLinearGradient(-PENCIL_HALF, 0, PENCIL_HALF, 0);
  // `cap` is the metal the eraser end is crimped with — brass, gunmetal, a printed white ferrule.
  // It is not a hat: the brief forbids costuming, so nothing sits on the pencil's head.
  const metal = CAP_COLOUR[look.cap] || { hi: '#FFE9AE', mid: '#D9A94C', lo: '#8E6720' };
  fg.addColorStop(0, metal.lo); fg.addColorStop(0.4, metal.hi); fg.addColorStop(1, metal.mid);
  inked(c, (p) => roundedBox(p, -PENCIL_HALF - 1.5, ferY, bw + 3, 9.5, 2), fg, 2.8);
  c.beginPath();
  c.moveTo(-PENCIL_HALF, ferY + 4.6); c.lineTo(PENCIL_HALF, ferY + 4.6);
  inkPen(c, 1.1); c.stroke();
  // The pencil's own rubber end, the pink block it stands on.
  const rg = c.createLinearGradient(-20, 0, 20, 0);
  rg.addColorStop(0, '#B25C74'); rg.addColorStop(0.38, '#F7C9D1'); rg.addColorStop(1, '#D86F81');
  inked(c, (p) => roundedBox(p, -20, ferY + 9, 40, 12, 3.5), rg, 2.8);
  c.fillStyle = 'rgba(29,22,25,.25)';
  c.fillRect(-20, ferY + 18, 40, 1.6);

  // Sharpened tip: wooden shoulder, then the graphite nib.
  const tipBase = top;
  const tipLen = look.tip === 'sharp' ? 30 : look.tip === 'worn' ? 18 : 22;
  const woodGrad = c.createLinearGradient(-18, tipBase, 18, tipBase - tipLen);
  woodGrad.addColorStop(0, '#F0D8AE');
  woodGrad.addColorStop(0.55, '#E3C08A');
  woodGrad.addColorStop(1, '#C79A62');
  c.beginPath();
  c.moveTo(-PENCIL_HALF, tipBase + 1);
  c.quadraticCurveTo(-14, tipBase - tipLen * 0.5, -5, tipBase - tipLen * 0.72);
  c.lineTo(5, tipBase - tipLen * 0.72);
  c.quadraticCurveTo(14, tipBase - tipLen * 0.5, PENCIL_HALF, tipBase + 1);
  c.closePath();
  c.fillStyle = woodGrad;
  c.fill();
  inkPen(c, 3);
  c.stroke();
  // The sharpened wood shows a printed grain.
  c.save();
  c.beginPath();
  c.moveTo(-PENCIL_HALF, tipBase);
  c.quadraticCurveTo(0, tipBase - tipLen * 0.8, PENCIL_HALF, tipBase);
  c.closePath();
  c.clip();
  patternOn(c, 'zigzag', -PENCIL_HALF, tipBase - tipLen, bw, tipLen, 'rgba(140,96,50,.35)');
  c.restore();

  const lead = LEAD_COLOUR[look.grade] || LEAD_COLOUR.HB;
  const nibTop = tipBase - tipLen * (look.tip === 'sharp' ? 1 : 0.82);
  if (look.tip === 'broken') {
    c.beginPath();
    c.moveTo(-5, tipBase - tipLen * 0.7);
    c.lineTo(-2, nibTop + 2);
    c.lineTo(0.5, nibTop + 6);
    c.lineTo(3, nibTop - 1);
    c.lineTo(5, tipBase - tipLen * 0.7);
    c.closePath();
    c.fillStyle = lead;
    c.fill();
    inkPen(c, 2.4);
    c.stroke();
  } else if (look.tip === 'worn') {
    c.beginPath();
    c.ellipse(0, nibTop + 3, 7, 9, 0, 0, TAU);
    c.fillStyle = lead;
    c.fill();
    inkPen(c, 2.6);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(-5, tipBase - tipLen * 0.72);
    c.lineTo(0, nibTop - 5);
    c.lineTo(5, tipBase - tipLen * 0.72);
    c.closePath();
    c.fillStyle = lead;
    c.fill();
    inkPen(c, 2.4);
    c.stroke();
  }
  c.fillStyle = PAPER_HI;
  c.fillRect(-1.4, tipBase - tipLen * 0.9, 1.6, 5);

  // Face. The eyes drift with attention (§13): down at the paper when drawing, up when startled.
  const fy = faceY;
  const eyeDY = (a.eyeY || 0) * 2.4;
  const browTilt = browTiltFor(mode);
  const browLift = mode === 'startled' ? -3 : mode === 'confused' ? -1.5 : 0;
  brow(c, -11, fy - 12 + browLift, 8, mode === 'confused' ? browTilt - 1.6 : browTilt, 2.8);
  brow(c, 11, fy - 12 + browLift, 8, mode === 'confused' ? browTilt + 1.6 : browTilt, 2.8);
  eye(c, -11.5, fy, 8, 10.5, mode, blink, look2, eyeDY);
  eye(c, 11.5, fy, 8, 10.5, mode, blink, look2, eyeDY);
  // The graphite smudge on the cheek is this pencil's signature mark.
  c.save();
  c.globalAlpha = 0.35;
  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(-19, fy + 12, 5.5, 3.2, -0.3, 0, TAU);
  c.fill();
  c.restore();
  mouth(c, 0, fy + 14, 6.2, mode);

  // Front arm: swings with the walk, lifts when startled, scribbles while drawing.
  const scribble = tool * (Math.sin((opts.time || 0) * 22) * 0.5 + 0.5);
  const armPhase = walk + 1.4 + scribble * 6 + (a.armSwing || 0) * 3.2;
  paperArm(c, PENCIL_HALF - 3, faceY + 52, 1, 29, armPhase, tool * 0.55 + cheer * 0.6 + (a.armLift || 0) * 0.8);

  // Ink drops flick off the hand while the pencil is used.
  if (tool > 0.15) {
    c.fillStyle = INK_COLOUR[look.ink] || INK;
    for (let i = 0; i < 3; i++) {
      const u = ((opts.time || 0) * 1.8 + i * 0.37) % 1;
      c.globalAlpha = (1 - u) * 0.8 * tool;
      c.beginPath();
      c.arc(22 + u * 26, faceY + 30 - u * 22 + u * u * 26, 1.8 + u * 1.4, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  // Model details: a clicker on a mechanical pencil, dust on charcoal, a sheen on a gilded barrel.
  if (mfx.clicker) {
    c.fillStyle = '#B9C0C8';
    c.beginPath(); c.roundRect(-7, top - 8, 14, 12, 3); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.roundRect(-4, top - 6, 5, 8, 2); c.fill();
  }
  if (mfx.sheen) {
    c.strokeStyle = 'rgba(255,244,214,.75)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-PENCIL_HALF + 5, faceY + 26); c.lineTo(-PENCIL_HALF + 5, faceY + 96); c.stroke();
  }
  if (mfx.engraved) {
    // Two gold bands pressed into the lacquer, the mark of the manuscript's own pencil.
    c.strokeStyle = 'rgba(214,161,63,.85)'; c.lineWidth = 2;
    for (const y of [faceY + 40, faceY + 46]) { c.beginPath(); c.moveTo(-PENCIL_HALF + 2, y); c.lineTo(PENCIL_HALF - 2, y); c.stroke(); }
  }
  if (mfx.pigment && tool > 0.05) {
    // Wax pigment flakes off a coloured pencil instead of graphite dust.
    c.fillStyle = INK_COLOUR[look.ink] || INK;
    for (let k = 0; k < 3; k++) {
      const u = ((opts.time || 0) * 1.1 + k * 0.33) % 1;
      c.globalAlpha = (1 - u) * 0.7 * tool;
      c.beginPath(); c.arc(18 + u * 14, faceY + 40 + u * 26, 1.4 + u, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }
  // The graphite tip leans into the page while drawing and trails behind on a jump (§76).
  if (Math.abs(a.tipBend || 0) > 0.002) {
    c.save();
    c.globalAlpha = 0.9;
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(0, top + 2);
    c.quadraticCurveTo((a.tipBend || 0) * 26, top - 12, (a.tipBend || 0) * 46, top - 20);
    c.stroke();
    c.restore();
  }
  if (mfx.dust) {
    c.fillStyle = 'rgba(52,52,60,.42)';
    for (let k = 0; k < 7; k++) {
      const dx = ((k * 37) % 41) - 20, dy = ((k * 53) % 60) + 20;
      c.beginPath(); c.arc(dx, faceY + 70 + dy, 1.6 + (k % 3), 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}

/* ------------------------------------------------------------------ eraser */

const ER_HALF = 33;

// The three real silhouettes a block eraser has: slab, bevel, and a kneaded ball.
function eraserOutline(c, shape, top, bh) {
  c.beginPath();
  if (shape === 'round') { c.roundRect(-ER_HALF, top, ER_HALF * 2, bh, ER_HALF); return; }
  if (shape === 'wedge') {
    c.moveTo(-ER_HALF + 8, top);
    c.quadraticCurveTo(-ER_HALF, top, -ER_HALF - 2, top + 10);
    c.lineTo(-ER_HALF - 5, top + bh - 6);
    c.quadraticCurveTo(-ER_HALF - 5, top + bh, -ER_HALF + 5, top + bh);
    c.lineTo(ER_HALF - 2, top + bh);
    c.quadraticCurveTo(ER_HALF + 3, top + bh, ER_HALF + 2, top + bh - 8);
    c.lineTo(ER_HALF - 6, top + 8);
    c.quadraticCurveTo(ER_HALF - 8, top, ER_HALF - 14, top);
    c.closePath();
    return;
  }
  // block: the school eraser's chunky slab.
  c.roundRect(-ER_HALF, top, ER_HALF * 2, bh, 16);
}

export function drawEraser(c, look, a = {}, opts = {}) {
  const s = ERASER_SLEEVE[look.sleeve] || ERASER_SLEEVE.pearl;
  const mode = a.expression || 'idle';
  const walk = a.walk || 0;
  const tool = a.tool || 0;
  const lean = a.lean || 0;
  const cheer = a.cheer || 0;
  const look2 = a.look || 0;
  const blink = !!a.blinking;
  const shape = look.shape || 'block';
  const emfx = MODEL_FX.eraser[look.model] || {};
  const hScale = look.worn === 'chipped' ? 0.96 : look.worn === 'crumbly' ? 0.9 : 1;
  const bh = 76 * hScale * (emfx.height || 1);
  const bottom = -26;
  const top = bottom - bh;
  // The eraser is soft: much more squash than the pencil, a squash-and-settle on every landing.
  const sq = a.squash || 0, st = a.stretch || 0, breath = a.breath || 0;
  const press = a.press || 0;
  const sx = 1 + sq * 0.22 + st * 0.16 + press * 0.16 + breath * 0.008;
  const sy = 1 - sq * 0.34 - press * 0.22 + st * 0.3 - breath * 0.008;
  const stepPhase = a.stepPhase !== undefined ? a.stepPhase : walk;
  const step = Math.sin(stepPhase) * 4;

  c.save();
  if (a.opacity !== undefined && a.opacity < 1) c.globalAlpha *= Math.max(0, a.opacity);
  c.rotate(a.tilt || 0);
  c.translate((a.slide || 0) * 6, 0);
  c.scale(sx * (emfx.flat || 1), sy);
  c.rotate(lean * 0.5);

  // Legs, rubber shoes, then the back arm.
  const liftL = Math.max(0, step) * 0.85, liftR = Math.max(0, -step) * 0.85;
  wireLeg(c, -14, bottom + 4, -17 - step * 0.45, -6, liftL);
  wireLeg(c, 14, bottom + 4, 17 - step * 0.45, 6, liftR);
  shoe(c, -17 - step * 0.45, 0, -1, liftL, s.lo);
  shoe(c, 17 - step * 0.45, 0, 1, liftR, s.lo);
  paperArm(c, -ER_HALF + 5, top + bh * 0.52, -1, 26, walk + Math.PI - (a.armSwing || 0) * 2.4, 0.12 + cheer * 0.5 + (a.armLift || 0) * 0.5, PAPER);

  // Rubber block.
  const grad = c.createLinearGradient(-ER_HALF, 0, ER_HALF, 0);
  grad.addColorStop(0, s.lo);
  grad.addColorStop(0.3, s.hi);
  grad.addColorStop(0.74, s.mid);
  grad.addColorStop(1, s.lo);
  eraserOutline(c, shape, top, bh);
  c.fillStyle = grad;
  c.fill();

  c.save();
  eraserOutline(c, shape, top, bh);
  c.clip();
  patternOn(c, look.pattern, -ER_HALF, top, ER_HALF * 2, bh, 'rgba(29,22,25,.20)');
  // Matte models (kneaded, ink) have no specular streak at all.
  if (!(MODEL_FX.eraser[look.model] || {}).matte) gloss(c, -ER_HALF, top, ER_HALF * 0.7, bh, 0.4);
  hatch(c, ER_HALF - 12, top, 12, bh, 'rgba(29,22,25,.18)', 6, 1.4);
  // Top face catches the light: one flat cream band, like a stamped highlight.
  c.fillStyle = 'rgba(255,248,230,.32)';
  c.fillRect(-ER_HALF, top, ER_HALF * 2, 7);

  // Paper sleeve: the cream band a real eraser is sold in, with serrated edges and a print.
  // The sleeve wraps the lower half of the rubber — never across the face.
  const bandTop = top + bh * 0.68;
  const bandH = 20;
  const serrate = (yy, dir) => {
    c.beginPath();
    c.moveTo(-ER_HALF, yy);
    for (let x = -ER_HALF; x < ER_HALF; x += 5) c.lineTo(x + 2.5, yy + dir * 1.6);
    c.lineTo(ER_HALF, yy);
  };
  if (look.collar === 'none' || look.collar === 'paper') {
    const flex = (a.sleeveFlex || 0) * 3;
    c.save();
    c.translate(0, flex);
    c.fillStyle = PAPER_HI;
    c.fillRect(-ER_HALF, bandTop, ER_HALF * 2, bandH);
    // One red print rule: the same correction red used for every other mark on the page.
    c.fillStyle = 'rgba(196,54,47,.8)';
    c.fillRect(-ER_HALF, bandTop + bandH * 0.5, ER_HALF * 2, bandH * 0.16);
    inkPen(c, 1.3);
    c.strokeStyle = 'rgba(29,22,25,.4)';
    serrate(bandTop, -1); c.stroke();
    serrate(bandTop + bandH, 1); c.stroke();
    // Printed brand line, the detail that makes it read as a shop-bought eraser.
    c.save();
    c.fillStyle = 'rgba(29,22,25,.62)';
    c.font = 'bold 7px "Courier Prime", monospace';
    c.textAlign = 'center';
    c.letterSpacing = '1px';
    c.fillText(look.collar === 'paper' ? 'INK & RUBBER' : 'RUBBER', 0, bandTop + bandH * 0.3);
    c.restore();
    c.restore();
  } else if (look.collar === 'washi') {
    c.fillStyle = PAPER_HI;
    c.fillRect(-ER_HALF, bandTop, ER_HALF * 2, bandH);
    patternOn(c, 'dots', -ER_HALF, bandTop, ER_HALF * 2, bandH, 'rgba(196,54,47,.55)');
    inkPen(c, 1.4);
    c.beginPath(); c.moveTo(-ER_HALF, bandTop); c.lineTo(ER_HALF, bandTop);
    c.moveTo(-ER_HALF, bandTop + bandH); c.lineTo(ER_HALF, bandTop + bandH); c.stroke();
  } else {
    const metal = look.collar === 'silver' ? { hi: '#FFFFFF', mid: '#C9D0DA', lo: '#8C97A8' } : { hi: '#FFD2B0', mid: '#D98A55', lo: '#9A5224' };
    const mg = c.createLinearGradient(-ER_HALF, 0, ER_HALF, 0);
    mg.addColorStop(0, metal.lo); mg.addColorStop(0.4, metal.hi); mg.addColorStop(1, metal.mid);
    c.fillStyle = mg;
    c.fillRect(-ER_HALF, bandTop, ER_HALF * 2, bandH);
    inkPen(c, 1.6);
    c.strokeRect(-ER_HALF, bandTop, ER_HALF * 2, bandH);
    c.strokeStyle = 'rgba(29,22,25,.25)';
    for (let x = -ER_HALF + 6; x < ER_HALF; x += 7) { c.beginPath(); c.moveTo(x, bandTop + 2); c.lineTo(x, bandTop + bandH - 2); c.stroke(); }
  }

  // Stamped marks, printed on the paper sleeve — the only place a real eraser is ever printed.
  const stampY = bandTop + bandH * 0.5;
  if (look.stamp === 'ring') {
    c.beginPath(); c.arc(ER_HALF - 12, stampY, 6, 0, TAU);
    inkPen(c, 1.8); c.strokeStyle = 'rgba(29,22,25,.6)'; c.stroke();
  } else if (look.stamp === 'tag') {
    c.save(); c.translate(ER_HALF - 13, stampY); c.rotate(0.18);
    inked(c, (p) => roundedBox(p, -7, -5, 14, 10, 2), '#E3A83B', 1.4);
    c.beginPath(); c.arc(-4, 0, 1.4, 0, TAU); c.fillStyle = INK; c.fill();
    c.restore();
  } else if (look.stamp === 'postmark') {
    c.save(); c.translate(-ER_HALF + 15, stampY); c.rotate(-0.2);
    c.globalAlpha = 0.7;
    c.beginPath(); c.arc(0, 0, 9, 0, TAU); inkPen(c, 1.6); c.stroke();
    c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(6, 6); c.lineTo(20, 12); c.stroke();
    c.restore();
  } else if (look.stamp === 'monogram') {
    c.save();
    c.font = 'bold 11px "Limelight", "Georgia", serif';
    c.textAlign = 'center';
    c.fillStyle = 'rgba(29,22,25,.55)';
    c.fillText('IR', 0, stampY + 4);
    c.restore();
  }

  // Worn edges: chips and crumbs printed straight into the silhouette.
  if (look.worn === 'chipped') {
    c.fillStyle = PAPER;
    for (const [bx, by, br] of [[-ER_HALF + 2, top + bh - 12, 5], [ER_HALF - 3, top + 18, 4]]) {
      c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
      inkPen(c, 2); c.stroke();
    }
  } else if (look.worn === 'crumbly') {
    for (let i = 0; i < 5; i++) {
      const bx = -ER_HALF + 6 + i * 13;
      c.beginPath(); c.arc(bx, top + bh - 2, 4.5, Math.PI, TAU); c.fillStyle = PAPER; c.fill();
      inkPen(c, 1.8); c.stroke();
    }
  }
  c.restore();

  // Outline last, so the bites and stamps keep the heavy print line.
  eraserOutline(c, shape, top, bh);
  inkPen(c, 3.4);
  c.stroke();

  // Face.
  const fy = top + 32;
  const browTilt = browTiltFor(mode);
  const eyeDY = (a.eyeY || 0) * 2.4;
  brow(c, -12, fy - 13 + (mode === 'startled' ? -3 : 0), 8, mode === 'confused' ? browTilt - 1.6 : browTilt, 2.8);
  brow(c, 12, fy - 13 + (mode === 'startled' ? -3 : 0), 8, mode === 'confused' ? browTilt + 1.6 : browTilt, 2.8);
  eye(c, -12.5, fy, 8, 10.5, mode, blink, look2, eyeDY);
  eye(c, 12.5, fy, 8, 10.5, mode, blink, look2, eyeDY);
  mouth(c, 0, fy + 15, 6, mode);

  // Front arm scrubs: the whole arm sweeps with the eraser's motion.
  const scrub = tool * Math.sin((opts.time || 0) * 16) * 0.7;
  paperArm(c, ER_HALF - 5, top + bh * 0.52, 1, 25, walk + 1.2 + scrub * 4 + (a.armSwing || 0) * 2.4, tool * 0.5 + cheer * 0.6 + (a.armLift || 0) * 0.6);

  // Rubber crumbs flick off while rubbing.
  if (tool > 0.15) {
    for (let i = 0; i < 4; i++) {
      const u = ((opts.time || 0) * 2.2 + i * 0.31) % 1;
      c.globalAlpha = (1 - u) * 0.75 * tool;
      c.fillStyle = s.mid;
      c.beginPath();
      c.arc(26 + u * 22, bottom - 4 - u * 18 + u * u * 22, 1.6 + u * 1.2, 0, TAU);
      c.fill();
      inkPen(c, 1);
      c.strokeStyle = INK;
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // Model details: a kneaded eraser has melted feet and a matte scumble; a chalk eraser sheds.
  {
    const mfx = MODEL_FX.eraser[look.model] || {};
    if (mfx.blob) {
      // A kneaded eraser never shines: it is a matte mass with grit pressed into it.
      c.fillStyle = 'rgba(96,86,92,.13)';
      for (let k2 = 0; k2 < 16; k2++) {
        const dx = ((k2 * 47) % 100) / 100 * (ER_HALF * 1.6) - ER_HALF * 0.8;
        const dy = ((k2 * 71) % 100) / 100 * (bh * 0.42) + top + bh * 0.42;
        c.beginPath(); c.arc(dx, dy, 0.9 + (k2 % 3) * 0.7, 0, TAU); c.fill();
      }
      // No gloss anywhere: one flat cream light across the crown instead.
      c.fillStyle = 'rgba(255,248,230,.22)';
      c.beginPath(); c.ellipse(0, top + bh * 0.2, ER_HALF * 0.72, bh * 0.16, 0, 0, TAU); c.fill();
    }
    if (mfx.felt) {
      // A board eraser is a wooden block with a felt pad: the pad is what touches the page.
      c.fillStyle = '#5B4A3C';
      c.beginPath(); c.roundRect(-ER_HALF + 1, bottom - 7, ER_HALF * 2 - 2, 9, 3); c.fill();
      c.fillStyle = 'rgba(246,240,226,.28)';
      for (let k = 0; k < 9; k++) c.fillRect(-ER_HALF + 5 + k * 7, bottom - 5, 2, 4);
      inkPen(c, 1.6); c.strokeStyle = 'rgba(29,22,25,.45)';
      c.beginPath(); c.roundRect(-ER_HALF + 1, bottom - 7, ER_HALF * 2 - 2, 9, 3); c.stroke();
    }
    if (mfx.cloth) {
      // Charcoal erasers come wrapped in cloth, stitched along the sides.
      c.strokeStyle = 'rgba(246,240,226,.22)'; c.lineWidth = 1.4;
      for (let k = 1; k <= 4; k++) {
        const yy = top + (bh / 5) * k;
        c.beginPath(); c.moveTo(-ER_HALF + 3, yy); c.lineTo(ER_HALF - 3, yy); c.stroke();
      }
      c.strokeStyle = 'rgba(246,240,226,.35)';
      c.beginPath(); c.moveTo(-ER_HALF + 4, top + 2); c.lineTo(-ER_HALF + 4, bottom - 4); c.stroke();
    }
    if (mfx.notch) {
      // The ink eraser has a chisel notch cut into one edge.
      c.save();
      c.fillStyle = PAPER;
      c.beginPath(); c.moveTo(-ER_HALF - 1, top + bh * 0.32); c.lineTo(-ER_HALF + 9, top + bh * 0.4); c.lineTo(-ER_HALF - 1, top + bh * 0.52); c.closePath(); c.fill();
      c.restore();
    }
    if (mfx.squeak) {
      // Vinyl keeps a hard, dry edge: one bright scratch of highlight, no softness.
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(ER_HALF - 9, top + 4); c.lineTo(ER_HALF - 4, bottom - 8); c.stroke();
    }
    if (mfx.dust) {
      c.fillStyle = 'rgba(246,240,226,.8)';
      for (let k2 = 0; k2 < 11; k2++) {
        const dx = ((k2 * 29) % 56) - 28, dy = ((k2 * 41) % 20);
        c.beginPath(); c.arc(dx, bottom + dy + 3, 1.2 + (k2 % 3) * 0.9, 0, TAU); c.fill();
      }
    }
  }
  c.restore();
}
/* ------------------------------------------------------------------ entry points */

// Height of the drawn character in local units, used to place shadows and speech bubbles.
export const CHAR_HEIGHT = { pencil: 214, eraser: 152 };

export function drawCharacter(c, kind, look, a = {}, opts = {}) {
  if (kind === 'eraser') return drawEraser(c, look, a, opts);
  const h = look.length === 'short' ? 0.84 : look.length === 'stub' ? 0.68 : 1;
  return drawPencil(c, look, a, { ...opts, height: h });
}

// A small standing portrait used by the phone customiser and the TV's cast cards.
// `ctx` is any 2D context; the drawing is scaled to fit `w` × `h` with a margin.
export function drawPortrait(ctx, kind, look, w, h, a = {}, opts = {}) {
  const full = CHAR_HEIGHT[kind];
  const fit = Math.min((h * 0.86) / full, (w * 0.6) / (kind === 'pencil' ? 92 : 108));
  ctx.save();
  ctx.translate(w / 2, h * 0.94);
  ctx.scale(fit, fit);
  // Ground line: a printed stamp shadow instead of a soft blur.
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 2, (kind === 'pencil' ? 30 : 38), 4.6, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  drawCharacter(ctx, kind, look, { ...a, lean: 0 }, opts);
  ctx.restore();
}
