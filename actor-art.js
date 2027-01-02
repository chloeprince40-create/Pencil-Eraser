// Actor art (§2, §7). Everything here is Canvas 2D paths in the print's palette: ink outlines, flat
// fills, rubber-hose curves, no images. Drawing only — the rules live in director.js, which this
// module reads and never writes.
//
// Tile coordinates come in; the board's own scale (`t` pixels per tile, `ox`/`oy` origin) is applied
// here so an actor sits on the same grid as the blocks and the cast.

import { MIDNIGHT } from './theme.js';

const INK = MIDNIGHT.ink;
const TAU = Math.PI * 2;
const OUTLINE = 3;

function line(c, a, b, width, colour) {
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.stroke();
}

function roundRect(c, x, y, w, h, r, fill, stroke = INK, lw = OUTLINE) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

// A dashed warning mark, so every attack is legible 1.5 s before it lands (§7 fairness).
function warnMark(c, x, y, w, h, t, colour = MIDNIGHT.tomato) {
  c.save();
  c.setLineDash([0.18 * t, 0.14 * t]);
  c.strokeStyle = colour;
  c.lineWidth = Math.max(1.5, t * 0.05);
  c.strokeRect(x, y, w, h);
  c.restore();
}

// ---------------------------------------------------------------- each actor

function drawChase(c, a, ox, oy, t) {
  const x = ox + a.x * t;
  if (a.def && a.def.art === 'inkwave') {
    // §8 reel VI: a wall of ink with the Blot surfing its crest.
    const top = oy + 1.6 * t, h = 9.4 * t;
    c.beginPath();
    c.moveTo(x - 3.0 * t, oy + 11 * t);
    c.quadraticCurveTo(x - 2.2 * t, oy + 3.0 * t, x - 0.2 * t, oy + 2.2 * t);
    c.quadraticCurveTo(x + 1.2 * t, oy + 3.2 * t, x, oy + 11 * t);
    c.closePath();
    c.fillStyle = 'rgba(27, 20, 16, 0.92)'; c.fill();
    c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(2, 0.06 * t); c.stroke();
    // Two eyes and a grin on the crest.
    for (const dx of [-0.55, 0.15]) {
      c.beginPath(); c.arc(x - 0.9 * t + dx * t, top + 0.4 * t, 0.16 * t, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.cream; c.fill();
    }
    c.beginPath();
    c.arc(x - 0.9 * t, top + 0.85 * t, 0.4 * t, 0.2, Math.PI - 0.2);
    c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(2, 0.05 * t); c.stroke();
    return;
  }
  if (a.def && a.def.art === 'tape') {
    // A roll of sticky tape rolling up behind you, with its tongue stuck to the floor.
    const top = oy + 3.4 * t, rr = 3.1 * t;
    c.beginPath(); c.arc(x - rr * 1.15, top + rr, rr, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    c.beginPath(); c.arc(x - rr * 1.15, top + rr, rr * 0.45, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.plum; c.fill(); c.stroke();
    // The sticky tail runs back along the floor to where the roll has been.
    c.beginPath();
    c.moveTo(x - rr * 0.2, top + rr);
    c.lineTo(x - 3.2 * t, oy + 10.6 * t);
    c.lineTo(x - 2.4 * t, oy + 10.6 * t);
    c.closePath();
    c.fillStyle = 'rgba(243, 227, 188, 0.75)'; c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    return;
  }
  const top = oy + 0.4 * t;
  const h = 10.6 * t;
  // Level 2's set piece: a big, friendly grumpy sharpener that rolls in from the left. It used to
  // be a dark brown gradient slab that read as a messy notebook; now it is flat teal metal with
  // a clear face, a silver blade plate with cream teeth, a turning crank and wood curls.
  const left = x - 2.3 * t, right = x;
  const bodyW = right - left;
  // Two little wheels peeking out under the body so it reads as a machine on the move.
  for (const wx of [left + bodyW * 0.3, left + bodyW * 0.72]) {
    c.beginPath(); c.arc(wx, oy + 11.05 * t, 0.34 * t, 0, TAU);
    c.fillStyle = MIDNIGHT.plum; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    c.beginPath(); c.arc(wx, oy + 11.05 * t, 0.12 * t, 0, TAU);
    c.fillStyle = MIDNIGHT.cream; c.fill();
  }
  // The body: rounded teal housing with two flat shade panels (no gradients, no clipping).
  roundRect(c, left, top, bodyW, h - 0.25 * t, 0.5 * t, MIDNIGHT.teal, INK, OUTLINE);
  roundRect(c, left + bodyW * 0.76, top + 0.5 * t, bodyW * 0.16, h - 1.4 * t, 0.2 * t, '#25655C', null);
  roundRect(c, left + bodyW * 0.1, top + 0.5 * t, bodyW * 0.07, h * 0.38, 0.14 * t, '#4FA091', null);
  // The silver blade plate on the front face, with the dark slot and cream teeth facing right.
  const plateX = right - 0.78 * t, plateY = top + 5.6 * t, plateW = 0.7 * t, plateH = 4.2 * t;
  roundRect(c, plateX, plateY, plateW, plateH, 0.18 * t, MIDNIGHT.dustyBlue, INK, OUTLINE);
  roundRect(c, plateX + 0.14 * t, plateY + 0.22 * t, plateW * 0.34, plateH - 0.44 * t, 0.1 * t, '#2B3B54', null);
  for (let i = 0; i < 7; i++) {
    const ty = plateY + 0.42 * t + i * 0.5 * t;
    const wobble = Math.sin((a.t || 0) * 9 + i) * 0.04 * t;
    roundRect(c, plateX + plateW - 0.28 * t + wobble, ty, 0.3 * t, 0.34 * t, 0.07 * t, MIDNIGHT.cream, INK, 1.6);
  }
  // The crank handle on top, turning as it rolls.
  const crankA = (a.t || 0) * 5;
  const crankX = left + bodyW * 0.42, crankY = top - 0.34 * t;
  line(c, { x: crankX, y: top + 0.1 * t }, { x: crankX, y: crankY }, Math.max(2, 0.13 * t), INK);
  c.beginPath(); c.arc(crankX, crankY, 0.18 * t, 0, TAU);
  c.fillStyle = MIDNIGHT.mustard; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE * 0.8; c.stroke();
  const knobX = crankX + Math.cos(crankA) * 0.55 * t, knobY = crankY + Math.sin(crankA) * 0.55 * t;
  line(c, { x: crankX, y: crankY }, { x: knobX, y: knobY }, Math.max(2, 0.13 * t), MIDNIGHT.mustard);
  c.beginPath(); c.arc(knobX, knobY, 0.17 * t, 0, TAU);
  c.fillStyle = MIDNIGHT.tomato; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE * 0.8; c.stroke();
  // Grumpy face low on the body, level with the players and left of the blade plate: cream eye
  // whites, ink pupils and brows, so it reads as a creature chasing them rather than a dark wall.
  const faceX = left + bodyW * 0.32, faceY = top + 7.3 * t;
  for (const side of [-1, 1]) {
    const ex = faceX + side * 0.42 * t;
    c.beginPath(); c.arc(ex, faceY, 0.33 * t, 0, TAU);
    c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    c.beginPath(); c.arc(ex + 0.06 * t, faceY + 0.04 * t, 0.15 * t, 0, TAU);
    c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(ex - 0.02 * t, faceY - 0.04 * t, 0.05 * t, 0, TAU);
    c.fillStyle = '#FFFFFF'; c.fill();
    // Angry brow: a short ink stroke pointing down toward the middle.
    line(c, { x: ex + side * 0.34 * t, y: faceY - 0.62 * t }, { x: ex - side * 0.06 * t, y: faceY - 0.4 * t }, Math.max(2, 0.11 * t), INK);
  }
  // A wobbly grumble of a mouth, cream on teal so it never reads as a black blot.
  c.beginPath();
  c.moveTo(faceX - 0.34 * t, faceY + 0.72 * t);
  c.quadraticCurveTo(faceX - 0.12 * t, faceY + 0.5 * t, faceX, faceY + 0.72 * t);
  c.quadraticCurveTo(faceX + 0.12 * t, faceY + 0.92 * t, faceX + 0.34 * t, faceY + 0.66 * t);
  c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(2, 0.1 * t); c.lineCap = 'round'; c.stroke();
  // Wood curls spilling from the chute on the left of the plate.
  c.strokeStyle = MIDNIGHT.mustard;
  c.lineWidth = Math.max(2, t * 0.09);
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(left - 0.16 * t - i * 0.3 * t, top + (7.2 + i * 0.85) * t, 0.32 * t, -0.9, 2.2);
    c.stroke();
  }
}

function drawDrop(c, a, ox, oy, t, reduceMotion) {
  const v = a.view;
  if (!v) return;
  const cx = ox + v.x * t;
  const floor = oy + 11 * t;
  const halfW = (v.w / 2) * t;
  // The growing shadow on the floor is the warning (§7).
  if (v.phase === 'warn') {
    const p = Math.min(1, v.shadow || 0);
    c.save();
    c.globalAlpha = 0.18 + 0.22 * p;
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(cx, floor - 0.06 * t, halfW * (0.3 + 0.7 * p), 0.16 * t * (0.4 + 0.6 * p), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    warnMark(c, cx - halfW, oy + 1 * t, halfW * 2, 9.6 * t, t, MIDNIGHT.rose);
    return;
  }
  if (v.phase === 'idle') return;
  const bottom = v.bottom * t + oy;
  const h = 1.0 * t;
  if (a.def && a.def.art === 'button') {
    // A giant coat button coming down flat: a disc with four holes and a thread.
    c.save();
    c.translate(cx, bottom - h / 2);
    c.beginPath(); c.arc(0, 0, Math.max(halfW, h * 0.5), 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.rose; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    c.beginPath(); c.arc(0, 0, Math.max(halfW, h * 0.5) * 0.72, 0, Math.PI * 2);
    c.strokeStyle = INK; c.lineWidth = Math.max(1, 0.04 * t); c.stroke();
    for (const [hx, hy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      c.beginPath();
      c.arc(hx * halfW * 0.3, hy * halfW * 0.3, Math.max(1.5, halfW * 0.12), 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.ink; c.fill();
    }
    line(c, -halfW * 0.3, -halfW * 0.3, halfW * 0.3, halfW * 0.3, Math.max(1, 0.05 * t), MIDNIGHT.cream);
    c.restore();
    return;
  }
  if (a.def && a.def.art === 'blade') {
    // A T-square coming down edge first: a long steel rule with a crossbar on top.
    c.save();
    c.translate(cx, bottom - h / 2);
    roundRect(c, -halfW * 0.9, -h * 0.5, halfW * 1.8, h * 0.92, 0.06 * t, MIDNIGHT.dustyBlue, INK, OUTLINE);
    roundRect(c, -halfW * 1.5, -h * 0.58, halfW * 3, h * 0.16, 0.05 * t, MIDNIGHT.dustyBlue, INK, OUTLINE);
    line(c, -halfW * 0.9, h * 0.34, halfW * 0.9, h * 0.34, Math.max(1, 0.05 * t), INK);
    c.restore();
    return;
  }
  if (a.def && a.def.art === 'sandbag') {
    // A stitched sandbag: a fat sack with a tie at the top and a slack seam.
    c.save();
    c.translate(cx, bottom - h / 2);
    c.beginPath();
    c.moveTo(-halfW * 0.85, h * 0.42);
    c.quadraticCurveTo(-halfW * 1.05, -h * 0.1, -halfW * 0.3, -h * 0.5);
    c.lineTo(halfW * 0.3, -h * 0.5);
    c.quadraticCurveTo(halfW * 1.05, -h * 0.1, halfW * 0.85, h * 0.42);
    c.closePath();
    c.fillStyle = MIDNIGHT.mustard; c.fill();
    c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    // The tie, and two stitches of the seam.
    line(c, -halfW * 0.34, -h * 0.5, halfW * 0.34, -h * 0.5, Math.max(2, 0.1 * t), MIDNIGHT.ink);
    line(c, -halfW * 0.5, h * 0.1, halfW * 0.5, h * 0.1, Math.max(1, 0.04 * t), MIDNIGHT.ink);
    c.restore();
    return;
  }
  // A rose mug, rim down, on its way to the floor. Flat shapes, a clear handle and a friendly
  // grumpy face: the old dark coffee rings and plum drip read as black marks a player could not
  // understand, so they are gone.
  const sway = reduceMotion ? 0 : Math.sin((a.t || 0) * 6) * 0.05 * t;
  const bw = halfW * 0.7, bwH = h * 0.94;
  c.save();
  c.translate(cx + sway, bottom - h / 2);
  // Handle on the right, drawn first so the cup overlaps its root.
  c.beginPath();
  c.arc(bw + 0.12 * t, -0.04 * t, 0.28 * t, -Math.PI * 0.46, Math.PI * 0.46);
  c.strokeStyle = INK; c.lineWidth = Math.max(3, 0.16 * t); c.lineCap = 'round'; c.stroke();
  c.strokeStyle = MIDNIGHT.rose; c.lineWidth = Math.max(1.4, 0.09 * t); c.stroke();
  roundRect(c, -bw, -bwH / 2, bw * 2, bwH, 0.2 * t, MIDNIGHT.rose);
  // A cream rim band along the top edge (the mug is upside down, so it sits at the top).
  c.save();
  c.beginPath();
  c.roundRect(-bw, -bwH / 2, bw * 2, bwH, 0.2 * t);
  c.clip();
  c.fillStyle = MIDNIGHT.cream;
  c.fillRect(-bw, -bwH / 2, bw * 2, 0.16 * t);
  c.restore();
  roundRect(c, -bw, -bwH / 2, bw * 2, bwH, 0.2 * t, null, INK, OUTLINE);
  // Two cross eyes (upside down and cross) and a down-turned mouth in cream, never black blobs.
  for (const dx of [-0.2, 0.2]) {
    line(c, { x: dx * t - 0.07 * t, y: -0.1 * t }, { x: dx * t + 0.07 * t, y: 0.06 * t }, Math.max(2, 0.05 * t), INK);
    line(c, { x: dx * t + 0.07 * t, y: -0.1 * t }, { x: dx * t - 0.07 * t, y: 0.06 * t }, Math.max(2, 0.05 * t), INK);
  }
  c.beginPath();
  c.arc(0, 0.14 * t, 0.13 * t, Math.PI * 0.15, Math.PI * 0.85);
  c.strokeStyle = INK; c.lineWidth = Math.max(2, 0.045 * t); c.lineCap = 'round'; c.stroke();
  c.restore();
}

function drawFly(c, a, ox, oy, t) {
  const list = a.views && a.views.length ? a.views : (a.view ? [a.view] : []);
  for (const v of list) {
    if (v.phase === 'warn') {
      // The mark sits on the ground where the staple will leave from.
      warnMark(c, ox + v.x * t - 0.3 * t, oy + (v.y - 0.3) * t, 0.6 * t, 0.6 * t, t, MIDNIGHT.mustard);
      continue;
    }
    const cx = ox + v.x * t, cy = oy + v.y * t;
    const r = (v.r || 0.25) * t;
    if (a.def && a.def.art === 'droplet') {
      // A drop of the Blot: a teardrop with a wet highlight.
      c.save();
      c.translate(cx, cy);
      c.beginPath();
      c.moveTo(0, -r * 1.5);
      c.quadraticCurveTo(r * 1.2, r * 0.2, 0, r * 1.1);
      c.quadraticCurveTo(-r * 1.2, r * 0.2, 0, -r * 1.5);
      c.fillStyle = MIDNIGHT.ink; c.fill();
      c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(1.5, r * 0.18); c.stroke();
      c.beginPath(); c.arc(-r * 0.3, r * 0.1, r * 0.2, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.cream; c.fill();
      c.restore();
      continue;
    }
    if (a.def && a.def.art === 'marble') {
      // A glass marble: a bright ball with a highlight and a twist of colour inside.
      c.save();
      c.translate(cx, cy);
      c.beginPath(); c.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.dustyBlue; c.fill();
      c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
      c.beginPath(); c.ellipse(-r * 0.4, r * 0.15, r * 0.55, r * 0.22, 0.6, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.tomato; c.fill();
      c.beginPath(); c.arc(-r * 0.4, -r * 0.45, r * 0.22, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.cream; c.fill();
      c.restore();
      continue;
    }
    if (a.def && a.def.art === 'note') {
      // A note off the snapping band: a crotchet with its flag.
      c.save();
      c.translate(cx, cy);
      c.beginPath(); c.ellipse(r * 0.6, r * 0.7, r * 0.62, r * 0.48, -0.4, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.ink; c.fill();
      line(c, { x: r * 1.15, y: r * 0.6 }, { x: r * 1.15, y: -r * 1.1 }, Math.max(2, r * 0.22), MIDNIGHT.ink);
      c.beginPath();
      c.moveTo(r * 1.15, -r * 1.1);
      c.quadraticCurveTo(r * 1.9, -r * 0.7, r * 1.3, -r * 0.1);
      c.strokeStyle = MIDNIGHT.ink; c.lineWidth = Math.max(2, r * 0.2); c.stroke();
      c.restore();
      continue;
    }
    if (a.def && a.def.art === 'pencil') {
      // A loose pencil, rolling along its own length: hex body, a point and an eraser end.
      c.save();
      c.translate(cx, cy);
      roundRect(c, -r * 2.2, -r * 0.5, r * 4.4, r, r * 0.2, MIDNIGHT.mustard, INK, OUTLINE);
      c.beginPath(); c.moveTo(-r * 2.2, -r * 0.5); c.lineTo(-r * 3.0, 0); c.lineTo(-r * 2.2, r * 0.5); c.closePath();
      c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.stroke();
      roundRect(c, r * 2.0, -r * 0.5, r * 0.6, r, r * 0.18, MIDNIGHT.rose, INK, OUTLINE);
      c.restore();
      continue;
    }
    if (a.def && a.def.art === 'bird') {
      // A wooden cuckoo on a spring, beak first, with its little tail trailing.
      c.save();
      c.translate(cx, cy);
      c.beginPath(); c.ellipse(0, 0, r * 1.5, r * 1.05, 0, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.mustard; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
      c.beginPath(); c.moveTo(-r * 1.4, 0); c.lineTo(-r * 2.1, -r * 0.7); c.lineTo(-r * 2.1, r * 0.5); c.closePath();
      c.fillStyle = MIDNIGHT.mustard; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-r * 1.4, 0); c.lineTo(-r * 2.3, r * 0.05); c.lineTo(-r * 1.4, r * 0.45); c.closePath();
      c.fillStyle = MIDNIGHT.tomato; c.fill();
      c.beginPath(); c.arc(r * 0.6, -r * 0.3, r * 0.2, 0, Math.PI * 2); c.fillStyle = INK; c.fill();
      c.restore();
      continue;
    }
    c.save();
    c.translate(cx, cy);
    c.rotate(Math.PI / 2);
    // A staple: a flat crown with two prongs.
    roundRect(c, -r * 1.5, -r * 0.35, r * 3, r * 0.7, r * 0.28, MIDNIGHT.dustyBlue, INK, OUTLINE);
    line(c, -r * 1.1, r * 0.25, -r * 1.1, r * 1.15, Math.max(2, r * 0.45), MIDNIGHT.dustyBlue);
    line(c, r * 1.1, r * 0.25, r * 1.1, r * 1.15, Math.max(2, r * 0.45), MIDNIGHT.dustyBlue);
    c.restore();
  }
}

// Old Tock: a grandfather clock with legs and a pendulum it swings at you (§9). The case is the body,
// the arm in the view is the pendulum, and the keyhole is the weak spot.
function drawClockBoss(c, a, ox, oy, t, now) {
  const v = a.view || {};
  const x = v.x ?? a.x ?? 16;
  const tone = a.hits >= 2 ? MIDNIGHT.tomato : a.hits === 1 ? MIDNIGHT.plum : MIDNIGHT.teal;
  const w = 2.1 * t;
  const top = oy + 1.1 * t, bottom = oy + 11 * t;
  const cx = ox + x * t;
  // Legs and feet.
  for (const side of [-1, 1]) {
    line(c, { x: cx + side * w * 0.32, y: bottom }, { x: cx + side * w * 0.42, y: bottom + 0.5 * t }, 0.14 * t, INK);
  }
  roundRect(c, cx - w / 2, top, w, bottom - top, 0.3 * t, tone);
  // The face, with the numerals hinted and the hands telling the stage's own time.
  const fy = top + 1.15 * t, fr = 0.62 * t;
  c.beginPath(); c.arc(cx, fy, fr, 0, Math.PI * 2);
  c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  const ang = now * 0.0012 % (Math.PI * 2);
  for (const [len, sp] of [[0.42, ang], [0.3, ang * 12]]) {
    line(c, { x: cx, y: fy }, { x: cx + Math.sin(sp) * fr * len, y: fy - Math.cos(sp) * fr * len }, 0.06 * t, INK);
  }
  // The keyhole: the weak spot, and it drips when the clock is dazed.
  c.beginPath(); c.arc(cx, bottom - 2.1 * t, 0.16 * t, 0, Math.PI * 2);
  c.fillStyle = a.dazed > 0 ? MIDNIGHT.mustard : MIDNIGHT.ink; c.fill();
  c.fillRect(cx - 0.05 * t, bottom - 2.05 * t, 0.1 * t, 0.32 * t);
  // The pendulum: rod from the pivot in the view to its bob.
  const seg = v.seg;
  if (seg) {
    line(c, { x: ox + seg.ax * t, y: oy + seg.ay * t }, { x: ox + seg.bx * t, y: oy + seg.by * t }, 0.13 * t, MIDNIGHT.mustard);
    c.beginPath();
    c.arc(ox + seg.bx * t, oy + seg.by * t, 0.34 * t, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.brass; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  }
  if (a.dazed > 0) {
    // Crossed eyes and a bent hour hand tell you it is pinned.
    for (const side of [-1, 1]) {
      line(c, { x: cx + side * 0.18 * t - 0.1 * t, y: fy - 0.16 * t }, { x: cx + side * 0.18 * t + 0.1 * t, y: fy + 0.04 * t }, 0.04 * t, INK);
      line(c, { x: cx + side * 0.18 * t + 0.1 * t, y: fy - 0.16 * t }, { x: cx + side * 0.18 * t - 0.1 * t, y: fy + 0.04 * t }, 0.04 * t, INK);
    }
  }
}

// The Compass King (§9): a brass drawing compass that grew a crown and learned to walk. His legs are
// the compass's own two points, and the crown screw at his belly is the weak spot.
function drawCompassBoss(c, a, ox, oy, t, now) {
  const v = a.view || {};
  const x = v.x ?? a.x ?? 12;
  const cx = ox + x * t;
  const tone = a.hits >= 2 ? MIDNIGHT.tomato : a.hits === 1 ? MIDNIGHT.plum : MIDNIGHT.brass;
  // Legs first, so the case sits over their hinge.
  for (const sg of v.segs || []) {
    const ax = ox + sg.ax * t, ay = oy + sg.ay * t, bx = ox + sg.bx * t, by = oy + sg.by * t;
    line(c, { x: ax, y: ay }, { x: bx, y: by }, 0.22 * t, MIDNIGHT.ink);
    c.beginPath(); c.arc(bx, by, 0.26 * t, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.dustyBlue; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  }
  // The case.
  const top = oy + 5.2 * t, bottom = oy + 11 * t;
  roundRect(c, cx - 1.45 * t, top, 2.9 * t, bottom - top, 0.5 * t, tone, INK, OUTLINE);
  // Its dial.
  const fy = top + 1.5 * t, fr = 0.9 * t;
  c.beginPath(); c.arc(cx, fy, fr, 0, Math.PI * 2);
  c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  const ang = v.segs && v.segs[0] ? Math.atan2(v.segs[0].bx - v.segs[0].ax, v.segs[0].ay - v.segs[0].by) : 0;
  line(c, { x: cx, y: fy }, { x: cx + Math.sin(ang) * fr * 0.7, y: fy + Math.cos(ang) * fr * 0.7 }, 0.1 * t, MIDNIGHT.tomato);
  line(c, { x: cx, y: fy }, { x: cx - Math.sin(ang) * fr * 0.7, y: fy - Math.cos(ang) * fr * 0.7 }, 0.1 * t, MIDNIGHT.ink);
  // The crown screw: the weak spot, and it shines when he is dazed.
  const sy = oy + 9.25 * t;
  c.beginPath(); c.arc(cx, sy, 0.42 * t, 0, Math.PI * 2);
  c.fillStyle = a.dazed > 0 ? MIDNIGHT.mustard : MIDNIGHT.cream; c.fill();
  c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  line(c, { x: cx - 0.28 * t, y: sy }, { x: cx + 0.28 * t, y: sy + 0.1 * t }, 0.07 * t, INK);
  if (a.dazed > 0) {
    for (const side of [-1, 1]) {
      line(c, { x: cx + side * 0.5 * t - 0.12 * t, y: fy - 0.12 * t }, { x: cx + side * 0.5 * t + 0.12 * t, y: fy + 0.12 * t }, 0.05 * t, INK);
      line(c, { x: cx + side * 0.5 * t + 0.12 * t, y: fy - 0.12 * t }, { x: cx + side * 0.5 * t - 0.12 * t, y: fy + 0.12 * t }, 0.05 * t, INK);
    }
  }
}

// The Snapback Big Band (§9): a matchbox drummer wound round with rubber bands, with a drum on the
// floor in front of him. The knot on his tail is the weak spot, and the drum is what keeps the beat.
function drawBandBoss(c, a, ox, oy, t, now) {
  const v = a.view || {};
  const x = v.x ?? a.x ?? 12;
  const cx = ox + x * t;
  const tone = a.hits >= 2 ? MIDNIGHT.tomato : a.hits === 1 ? MIDNIGHT.plum : MIDNIGHT.teal;
  const bodyY = oy + 7.4 * t, bodyH = 3.2 * t, bodyW = 2.6 * t;
  // The drum, flat on the floor in front of the box.
  c.beginPath(); c.ellipse(cx, oy + 10.9 * t, 1.5 * t, 0.45 * t, 0, 0, Math.PI * 2);
  c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  roundRect(c, cx - 1.5 * t, oy + 10.1 * t, 3 * t, 0.85 * t, 0.2 * t, MIDNIGHT.mustard, INK, OUTLINE);
  // The matchbox body, with its label and a striker strip.
  roundRect(c, cx - bodyW / 2, bodyY, bodyW, bodyH, 0.24 * t, tone, INK, OUTLINE);
  c.fillStyle = MIDNIGHT.cream;
  c.fillRect(cx - bodyW / 2 + 0.2 * t, bodyY + 1.1 * t, bodyW - 0.4 * t, 0.6 * t);
  c.fillStyle = MIDNIGHT.ink;
  c.fillRect(cx - bodyW / 2 + 0.2 * t, bodyY + 2.1 * t, bodyW - 0.4 * t, 0.28 * t);
  // Two rubber bands wound round the box, and a bow at the top.
  for (let i = 0; i < 2; i++) {
    line(c, { x: cx - bodyW / 2 - 0.1 * t, y: bodyY + (0.7 + i * 1.6) * t }, { x: cx + bodyW / 2 + 0.1 * t, y: bodyY + (0.55 + i * 1.6) * t }, 0.09 * t, MIDNIGHT.rose);
  }
  // The mallet: up on the beat, down on the chop.
  const chop = v.phase === 'chop' && v.targetX != null;
  const tipY = chop ? (v.y ?? 10) : 7.0;
  line(c, { x: cx + 0.9 * t, y: bodyY + 0.6 * t }, { x: cx + 1.1 * t, y: oy + tipY * t }, 0.11 * t, MIDNIGHT.ink);
  c.beginPath(); c.arc(cx + 1.1 * t, oy + tipY * t, 0.26 * t, 0, Math.PI * 2);
  c.fillStyle = MIDNIGHT.cream; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  // The knot: the weak spot, lit while he is dazed.
  const ky = oy + 9.25 * t;
  c.beginPath(); c.ellipse(cx - 0.2 * t, ky, 0.5 * t, 0.34 * t, 0.4, 0, Math.PI * 2);
  c.fillStyle = a.dazed > 0 ? MIDNIGHT.mustard : MIDNIGHT.rose; c.fill();
  c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
  c.beginPath();
  c.moveTo(cx - 0.55 * t, ky);
  c.quadraticCurveTo(cx - 1.1 * t, ky - 0.5 * t, cx - 1.1 * t, ky + 0.1 * t);
  c.strokeStyle = a.dazed > 0 ? MIDNIGHT.mustard : MIDNIGHT.rose; c.lineWidth = Math.max(2, 0.08 * t); c.stroke();
  if (a.dazed > 0) {
    for (let i = 0; i < 3; i++) {
      const ang = (now || 0) / 300 + i * 2.1;
      line(c, { x: cx - 0.2 * t + Math.cos(ang) * 0.7 * t, y: ky + Math.sin(ang) * 0.5 * t },
        { x: cx - 0.2 * t + Math.cos(ang) * 1.0 * t, y: ky + Math.sin(ang) * 0.72 * t }, 0.06 * t, MIDNIGHT.cream);
    }
  }
}

// The Blot (§8 reel VI): a heap of ink with two eyes, a grin, and a wet shine where the eraser got him.
function drawBlotBoss(c, a, ox, oy, t, now) {
  const v = a.view || {};
  const x = v.x ?? a.x ?? 12;
  const cx = ox + x * t;
  const fy = oy + 11 * t;
  const wob = Math.sin((now || 0) / 260) * 0.12 * t;
  c.beginPath();
  c.moveTo(cx - 2.2 * t, fy);
  c.quadraticCurveTo(cx - 2.5 * t + wob, fy - 3.4 * t, cx - 0.6 * t, fy - 4.2 * t);
  c.quadraticCurveTo(cx + 1.4 * t, fy - 4.6 * t - wob, cx + 1.8 * t, fy - 2.4 * t);
  c.quadraticCurveTo(cx + 2.3 * t, fy - 0.6 * t, cx + 1.9 * t, fy);
  c.closePath();
  c.fillStyle = MIDNIGHT.ink; c.fill();
  c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(2, 0.06 * t); c.stroke();
  // Eyes: crossed when he is pinned, and a grin either way.
  const ex = cx - 0.2 * t, ey = fy - 3.2 * t;
  for (const side of [-1, 1]) {
    c.beginPath(); c.arc(ex + side * 0.52 * t, ey, 0.28 * t, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.cream; c.fill();
    if (a.dazed > 0) {
      line(c, { x: ex + side * 0.52 * t - 0.14 * t, y: ey - 0.14 * t }, { x: ex + side * 0.52 * t + 0.14 * t, y: ey + 0.14 * t }, 0.05 * t, MIDNIGHT.ink);
      line(c, { x: ex + side * 0.52 * t + 0.14 * t, y: ey - 0.14 * t }, { x: ex + side * 0.52 * t - 0.14 * t, y: ey + 0.14 * t }, 0.05 * t, MIDNIGHT.ink);
    } else {
      c.beginPath(); c.arc(ex + side * 0.52 * t + 0.06 * t, ey + 0.02 * t, 0.11 * t, 0, Math.PI * 2);
      c.fillStyle = MIDNIGHT.ink; c.fill();
    }
  }
  c.beginPath(); c.arc(ex, fy - 2.35 * t, 0.5 * t, 0.25, Math.PI - 0.25);
  c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(2, 0.07 * t); c.stroke();
  // The wet shine is the weak spot.
  const wy = oy + 9.25 * t;
  c.beginPath(); c.arc(cx + 0.5 * t, wy, 0.34 * t, 0, Math.PI * 2);
  c.fillStyle = a.dazed > 0 ? MIDNIGHT.mustard : 'rgba(243, 227, 188, 0.5)';
  c.fill(); c.strokeStyle = MIDNIGHT.cream; c.lineWidth = 2; c.stroke();
}

function drawBoss(c, a, ox, oy, t, now) {
  const v = a.view;
  if (!v) return;
  if (a.def && a.def.art === 'blot') return drawBlotBoss(c, a, ox, oy, t, now);
  if (a.def && a.def.art === 'band') return drawBandBoss(c, a, ox, oy, t, now);
  if (a.def && a.def.art === 'clock') return drawClockBoss(c, a, ox, oy, t, now);
  if (a.def && a.def.art === 'compass') return drawCompassBoss(c, a, ox, oy, t, now);
  const drawScissors = (x, y, tilt, colour) => {
    const cx = ox + x * t, cy = oy + y * t;
    c.save();
    c.translate(cx, cy);
    c.rotate(tilt);
    // Two blades in a bonnet: handles at the bottom, blades up.
    for (const s of [-1, 1]) {
      c.save();
      c.rotate(s * 0.22);
      roundRect(c, s * 0.1 * t - 0.11 * t, -1.0 * t, 0.22 * t, 1.5 * t, 0.1 * t, MIDNIGHT.cream);
      c.restore();
      c.beginPath();
      c.ellipse(s * 0.42 * t, 0.85 * t, 0.2 * t, 0.26 * t, s * 0.3, 0, Math.PI * 2);
      c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    }
    // The bonnet, and the rivet at the pivot: the weak spot.
    c.beginPath();
    c.moveTo(-0.55 * t, -1.0 * t);
    c.quadraticCurveTo(0, -1.55 * t, 0.55 * t, -1.0 * t);
    c.closePath();
    c.fillStyle = colour; c.fill();
    c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    c.beginPath(); c.arc(0, 0.02 * t, 0.19 * t, 0, Math.PI * 2);
    c.fillStyle = a.dazed > 0 ? MIDNIGHT.mustard : MIDNIGHT.brass;
    c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    if (a.dazed > 0) {
      // Dazed: three little stars circling the bonnet.
      for (let i = 0; i < 3; i++) {
        const ang = now * 0.004 + (i * Math.PI * 2) / 3;
        c.beginPath();
        c.arc(Math.cos(ang) * 0.6 * t, -1.35 * t + Math.sin(ang) * 0.22 * t, 0.09 * t, 0, Math.PI * 2);
        c.fillStyle = MIDNIGHT.mustard; c.fill();
      }
    }
    c.restore();
  };
  const hitsShown = a.hits || 0;
  if (v.phase === 'dazed') {
    drawScissors(v.x, v.y - 1, Math.sin(now * 0.003) * 0.12, MIDNIGHT.teal);
    // A wet, dripping rivet: rub it.
    c.save();
    c.globalAlpha = 0.85;
    c.fillStyle = MIDNIGHT.teal;
    c.beginPath();
    c.ellipse(ox + v.x * t, oy + (v.y - 1 + 0.05) * t, 0.3 * t, 0.12 * t, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    return;
  }
  if (v.phase === 'chopWarn') {
    warnMark(c, ox + (v.targetX - (v.w || 2.4) / 2) * t, oy + 1 * t, (v.w || 2.4) * t, 9.6 * t, t, MIDNIGHT.rose);
    drawScissors(a.def.weak.x, a.def.weak.y + 1, 0, hitsShown >= 2 ? MIDNIGHT.tomato : MIDNIGHT.teal);
    return;
  }
  const tilt = v.phase === 'charge' ? (v.dirX || 1) * -0.3 : 0;
  drawScissors(v.x, v.y - 1, tilt, hitsShown >= 2 ? MIDNIGHT.tomato : hitsShown === 1 ? MIDNIGHT.plum : MIDNIGHT.teal);
}

function drawHand(c, a, ox, oy, t) {
  const s = a.view && a.view.seg;
  if (!s) return;
  line(c, { x: ox + s.ax * t, y: oy + s.ay * t }, { x: ox + s.bx * t, y: oy + s.by * t }, 0.3 * t, MIDNIGHT.cream);
  line(c, { x: ox + s.ax * t, y: oy + s.ay * t }, { x: ox + s.bx * t, y: oy + s.by * t }, 0.3 * t + OUTLINE, 'rgba(0,0,0,0)');
  // "A yarn-ball wrecking ball": the tip is a wound ball of thread, not a bare hook.
  const yarn = a.def && a.def.art === 'yarn';
  const r = (yarn ? 0.46 : 0.22) * t;
  c.beginPath();
  c.arc(ox + s.bx * t, oy + s.by * t, r, 0, Math.PI * 2);
  c.fillStyle = MIDNIGHT.mustard; c.fill();
  if (yarn) {
    c.save();
    c.clip();
    c.strokeStyle = MIDNIGHT.ink; c.lineWidth = 0.05 * t; c.globalAlpha = 0.55;
    for (let k = -2; k <= 2; k++) {
      c.beginPath();
      c.arc(ox + (s.bx + k * 0.16) * t, oy + (s.by + 0.5) * t, 0.9 * t, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
    }
    c.restore();
  }
  c.beginPath();
  c.arc(ox + s.bx * t, oy + s.by * t, r, 0, Math.PI * 2);
  c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
}

function drawSpin(c, a, ox, oy, t) {
  const s = a.view && a.view.seg;
  if (!s) return;
  if (a.def && a.def.art === 'needle') {
    // Stage 17's compass needle: a brass pivot, a red north end and a white south end.
    const ax = ox + s.ax * t, ay = oy + s.ay * t, bx = ox + s.bx * t, by = oy + s.by * t;
    line(c, { x: ax, y: ay }, { x: bx, y: by }, 0.26 * t, MIDNIGHT.cream);
    line(c, { x: (ax + bx) / 2, y: (ay + by) / 2 }, { x: bx, y: by }, 0.26 * t, MIDNIGHT.tomato);
    c.beginPath(); c.arc(bx, by, 0.2 * t, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.tomato; c.fill(); c.strokeStyle = INK; c.lineWidth = OUTLINE; c.stroke();
    c.beginPath(); c.arc(ax, ay, 0.3 * t, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.brass; c.fill(); c.stroke();
    return;
  }
  line(c, { x: ox + s.ax * t, y: oy + s.ay * t }, { x: ox + s.bx * t, y: oy + s.by * t }, 0.3 * t, INK);
  c.beginPath();
  c.arc(ox + s.bx * t, oy + s.by * t, 0.18 * t, 0, Math.PI * 2);
  c.fillStyle = MIDNIGHT.ink; c.fill();
}

function drawZone(c, a, ox, oy, t) {
  const v = a.view;
  if (!v) return;
  const x0 = ox + v.x0 * t, x1 = ox + v.x1 * t, y = oy + 10.4 * t;
  c.save();
  c.globalAlpha = 0.5;
  c.fillStyle = v.zone === 'glue' ? (v.rubbed ? 'rgba(0,0,0,0)' : MIDNIGHT.plum) : MIDNIGHT.teal;
  c.fillRect(x0, y, x1 - x0, 0.5 * t);
  c.globalAlpha = 0.9;
  c.strokeStyle = INK; c.lineWidth = Math.max(1, t * 0.04);
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
  if (v.warn > 0) {
    // The battery has thrown the lever before; here it is yawning, about to do it again.
    c.globalAlpha = 0.35 + 0.5 * v.warn;
    c.fillStyle = MIDNIGHT.mustard;
    c.fillRect(x0, y, x1 - x0, 0.5 * t);
    c.globalAlpha = 1;
  }
  if (a.def && a.def.art === 'strip') {
    // The cutting room floor: a film strip with sprocket holes running backwards.
    const drift = (((a.t * (v.v || -0.6)) % 1) + 1) % 1;
    c.globalAlpha = 0.75;
    c.fillStyle = MIDNIGHT.ink;
    c.fillRect(x0, y, x1 - x0, 0.5 * t);
    c.globalAlpha = 1;
    c.fillStyle = MIDNIGHT.cream;
    for (let hx = x0 + drift * t * 2; hx < x1; hx += 2 * t) {
      c.fillRect(hx, y + 0.08 * t, 0.22 * t, 0.14 * t);
      c.fillRect(hx, y + 0.3 * t, 0.22 * t, 0.14 * t);
    }
    c.restore();
    return;
  }
  if (v.zone !== 'glue') {
    const drift = ((a.t * (v.v || 1)) % 1 + 1) % 1;
    for (let x = x0 + drift * t; x < x1; x += t) {
      line(c, { x: x - 0.14 * t, y: y + 0.25 * t }, { x: x + 0.1 * t, y: y + 0.25 * t }, Math.max(1.5, t * 0.05), MIDNIGHT.cream);
    }
  }
  c.restore();
}

function drawTiles(c, V, a, ox, oy, t) {
  const v = a.view;
  if (!v) return;
  for (const [x, y] of v.cells) {
    const code = V.grid && V.grid[y] ? V.grid[y][x] : '.';
    if (code === '.' || code === ' ') continue;
    c.save();
    c.globalAlpha = v.flash > 0 ? 0.35 + 0.65 * (1 - v.flash) : 1;
    roundRect(c, ox + x * t + 0.06 * t, oy + y * t + 0.06 * t, 0.88 * t, 0.88 * t, 0.14 * t, MIDNIGHT.mustard, INK, 2);
    c.restore();
  }
}

// The Blot's hand (§8 reel IV): a huge inky glove leaning in over the wall it just drew.
function drawBlot(c, a, ox, oy, t, now) {
  const v = a.view;
  if (!v) return;
  const x = ox + (v.x + 0.5) * t, y = oy + v.y * t;
  c.save();
  if (v.phase === 'rubbed') c.globalAlpha = 0.25;
  else if (v.phase === 'waiting') c.globalAlpha = 0.45;
  // The palm, coming down out of the dark above the wall.
  c.beginPath();
  c.moveTo(x - 1.6 * t, y - 3.4 * t);
  c.lineTo(x + 1.4 * t, y - 3.4 * t);
  c.lineTo(x + 0.9 * t, y - 0.2 * t);
  c.quadraticCurveTo(x, y + 0.5 * t, x - 0.9 * t, y - 0.2 * t);
  c.closePath();
  c.fillStyle = MIDNIGHT.plum; c.fill();
  c.strokeStyle = MIDNIGHT.cream; c.lineWidth = Math.max(2, 0.06 * t); c.stroke();
  // Four fingers over the top of the wall.
  for (let i = 0; i < 4; i++) {
    const fx = x - 1.05 * t + i * 0.62 * t;
    roundRect(c, fx, y - 1.35 * t, 0.34 * t, 1.3 * t, 0.16 * t, MIDNIGHT.plum, MIDNIGHT.cream, 2);
  }
  // A drip, when it has just drawn something.
  if (v.phase === 'drawn') {
    const d = 0.4 + 0.2 * Math.sin((now || 0) / 400);
    c.beginPath(); c.ellipse(x + 0.55 * t, y + 0.6 * t + d * t * 0.4, 0.09 * t, 0.16 * t, 0, 0, Math.PI * 2);
    c.fillStyle = MIDNIGHT.plum; c.fill();
  }
  c.restore();
}

// A stage marked `dark` only shows a circle around each character, plus all ink (§7).
function drawDark(c, V, dir, ox, oy, t, W, H) {
  const big = dir.actors.find((a) => a.kind === 'dark');
  if (!big) return;
  c.save();
  c.fillStyle = 'rgba(12, 9, 7, 0.92)';
  c.beginPath();
  c.rect(ox - 2 * t, oy - 2 * t, (W + 4) * t, (H + 4) * t);
  for (const l of dir.lights) {
    c.moveTo(ox + (l.x + l.r) * t, oy + l.y * t);
    c.arc(ox + l.x * t, oy + l.y * t, l.r * t, 0, Math.PI * 2);
  }
  c.fill('evenodd');
  // Ink stays lit.
  c.globalAlpha = 1;
  c.strokeStyle = INK;
  c.lineWidth = Math.max(2, t * 0.12);
  for (const s of V.inkStrokes || []) {
    if (s.length < 2) continue;
    c.beginPath();
    s.forEach((p, i) => (i ? c.lineTo(ox + p.x * t, oy + p.y * t) : c.moveTo(ox + p.x * t, oy + p.y * t)));
    c.stroke();
  }
  c.restore();
}

// ------------------------------------------------------------------ the door

// Draws every actor in the state. Called inside the camera transform, after the board's ink and
// before the cast, so actors sit on the same layer as the blocks they threaten.
export function drawActors(c, V, ox, oy, t, opts = {}) {
  const dir = V && V.dir;
  if (!dir || !dir.actors || !dir.actors.length) return;
  const now = opts.now || 0;
  const reduceMotion = !!opts.reduceMotion;
  for (const a of dir.actors) {
    if (a.dead) continue;
    switch (a.kind) {
      case 'chase': drawChase(c, a, ox, oy, t); break;
      case 'drop': drawDrop(c, a, ox, oy, t, reduceMotion); break;
      case 'fly': drawFly(c, a, ox, oy, t); break;
      case 'boss': drawBoss(c, a, ox, oy, t, now); break;
      case 'blot': drawBlot(c, a, ox, oy, t, now); break;
      case 'hand': drawHand(c, a, ox, oy, t); break;
      case 'spin': drawSpin(c, a, ox, oy, t); break;
      case 'zone': drawZone(c, a, ox, oy, t); break;
      case 'tiles': drawTiles(c, V, a, ox, oy, t); break;
      default: break;
    }
  }
}

// The darkness pass goes over the whole picture, after the cast has been drawn.
export function drawActorDarkness(c, V, ox, oy, t, W, H) {
  const dir = V && V.dir;
  if (!dir) return;
  drawDark(c, V, dir, ox, oy, t, W, H);
}

// The inkwell: a bottle on the floor at x=3 (and x=26 on a 48-wide stage), with its cooldown ring.
export function drawInkwells(c, V, ox, oy, t) {
  const dir = V && V.dir;
  if (!dir || !dir.wells || !dir.wells.length) return;
  for (const w of dir.wells) {
    const x = ox + (w.x + 0.5) * t, y = oy + 10.55 * t;
    roundRect(c, x - 0.22 * t, y - 0.5 * t, 0.44 * t, 0.5 * t, 0.1 * t, MIDNIGHT.ink, INK, 2);
    roundRect(c, x - 0.1 * t, y - 0.62 * t, 0.2 * t, 0.16 * t, 0.05 * t, MIDNIGHT.brass, INK, 2);
    if (w.cd > 0) {
      c.save();
      c.globalAlpha = 0.5;
      c.strokeStyle = MIDNIGHT.brass;
      c.lineWidth = Math.max(1.5, t * 0.05);
      c.beginPath();
      c.arc(x, y - 0.25 * t, 0.34 * t, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - w.cd / 10));
      c.stroke();
      c.restore();
    }
  }
}

// §5: the lost frame on the stage — a glowing 0.6-tile film cell standing on the floor, bobbing a
// little and throwing a warm ring of light, so it is findable without a marker pointing at it.
export function drawLostFrame(ctx, V, ox, oy, t, now) {
  const f = V && V.frame;
  if (!f || f.found) return;
  const bob = Math.sin(now / 420) * 0.06;
  const x = ox + f.x * t;
  const y = oy + (f.y + bob) * t;
  const w = t * 0.34, h = t * 0.42;
  ctx.save();
  // The light it throws on the paper.
  const glow = ctx.createRadialGradient ? ctx.createRadialGradient(x, y, 0, x, y, t * 0.9) : null;
  if (glow) {
    glow.addColorStop(0, 'rgba(233,184,74,.4)');
    glow.addColorStop(1, 'rgba(233,184,74,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, t * 0.9, 0, TAU); ctx.fill();
  }
  // The cell: a dark film frame with two sprocket holes and a warm window.
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now / 900) * 0.08);
  ctx.fillStyle = '#2C3446';
  ctx.strokeStyle = '#E9B84A';
  ctx.lineWidth = Math.max(1.2, t * 0.03);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, t * 0.04); else ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(246,235,210,.9)';
  for (const dy of [-h * 0.34, h * 0.22]) {
    ctx.fillRect(-w * 0.36, dy, w * 0.16, h * 0.12);
    ctx.fillRect(w * 0.2, dy, w * 0.16, h * 0.12);
  }
  ctx.fillStyle = 'rgba(233,184,74,.75)';
  ctx.fillRect(-w * 0.12, -h * 0.42, w * 0.24, h * 0.84);
  ctx.restore();
}
