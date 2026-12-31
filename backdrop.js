// backdrop.js — the six reels behind (and in the corners in front of) play.
//
// Midnight Reel build spec §2.3: four layers moved against the camera — sky/wall at 0.1, far
// silhouettes at 0.3, mid props at 0.6, and dark foreground silhouettes in the two bottom corners
// at 1.2, never over a character or hazard. Each static layer is cached to an offscreen canvas;
// the mid props are alive and squash 4% on every music beat.
//
// No outlines in background art (§2.1), no gradients, and no unseeded randomness: every speck
// comes from a generator keyed off the layer, so two runs paint the same desk.
//
// API kept for app.js: createBackdrop() -> { update, drawBack, drawFront, drawRipples }.
import { MIDNIGHT } from './theme.js';
import { beatAt, reelIdOf, reelPalette } from './reel.js';
import { makeCanvas } from './canvas-factory.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v) => clamp(v, 0, 1);

export const PARALLAX = Object.freeze({ sky: 0.1, far: 0.3, mid: 0.6, front: 1.2 });

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(colour, amount) {
  const v = (colour || '#000000').replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
  const target = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  return '#' + ch.map((n) => Math.max(0, Math.min(255, Math.round(n + (target - n) * k))).toString(16).padStart(2, '0')).join('');
}

function box(c, x, y, w, h, r, colour) {
  c.fillStyle = colour;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function disc(c, x, y, r, colour) {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

// Flat speckle: cork, mat nap and dust. Seeded, so it is identical every run.
function speckle(c, x, y, w, h, colour, count, seed, size = 1.6) {
  const rand = seeded(seed);
  c.fillStyle = colour;
  for (let i = 0; i < count; i++) {
    const px = x + rand() * w;
    const py = y + rand() * h;
    const r = size * (0.5 + rand());
    c.beginPath();
    c.arc(px, py, r, 0, TAU);
    c.fill();
  }
}

/* ------------------------------------------------------------------ reel I — the cutting mat */
function matSky(c, w, h, pal) {
  c.fillStyle = pal.skyLow;
  c.fillRect(0, 0, w, h);
  c.fillStyle = pal.sky;
  c.fillRect(0, 0, w, h * 0.86);
  // The mat's own grid, printed under the play area at a whisper.
  c.strokeStyle = 'rgba(255,255,255,.09)';
  c.lineWidth = 1;
  const step = Math.max(24, h * 0.09);
  for (let x = 0; x < w; x += step) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
  for (let y = 0; y < h; y += step) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
  speckle(c, 0, 0, w, h, 'rgba(255,255,255,.06)', 90, 0x51a1);
  c.fillStyle = pal.floor;
  c.fillRect(0, h * 0.86, w, h * 0.14);
}

function matFar(c, w, h, pal) {
  // A window onto the night, with a moon that is already half asleep.
  const ww = w * 0.26;
  const wwh = h * 0.34;
  const x = w * 0.62;
  const y = h * 0.16;
  box(c, x - ww * 0.06, y - wwh * 0.06, ww * 1.12, wwh * 1.12, 10, shade(pal.sky, -0.18));
  box(c, x, y, ww, wwh, 8, shade(pal.sky, -0.34));
  const moonX = x + ww * 0.62;
  const moonY = y + wwh * 0.36;
  disc(c, moonX, moonY, wwh * 0.22, MIDNIGHT.cream);
  // Sleepy face: two shut eyes and a small smile, cut in the reel's own ink.
  c.strokeStyle = shade(pal.sky, -0.4);
  c.lineWidth = Math.max(1.5, wwh * 0.016);
  for (const side of [-1, 1]) {
    c.beginPath();
    c.arc(moonX + side * wwh * 0.08, moonY - wwh * 0.02, wwh * 0.045, Math.PI * 0.15, Math.PI * 0.85);
    c.stroke();
  }
  c.beginPath();
  c.arc(moonX, moonY + wwh * 0.05, wwh * 0.05, Math.PI * 0.2, Math.PI * 0.8);
  c.stroke();
  // Mullions.
  c.strokeStyle = shade(pal.sky, -0.2);
  c.lineWidth = Math.max(2, ww * 0.02);
  c.beginPath();
  c.moveTo(x + ww / 2, y); c.lineTo(x + ww / 2, y + wwh);
  c.moveTo(x, y + wwh / 2); c.lineTo(x + ww, y + wwh / 2);
  c.stroke();
  // Far shelf line.
  c.fillStyle = shade(pal.sky, -0.24);
  c.fillRect(0, h * 0.62, w, h * 0.05);
}

function matMid(c, w, h, pal, t) {
  const beat = beatAt(state.levelId, state.t);
  // The desk lamp nods in time with the music.
  const nod = Math.sin(t * 1.4) * 0.05;
  const lx = w * 0.14;
  const ly = h * 0.9;
  c.save();
  c.translate(lx, ly);
  c.rotate(nod * 0.5);
  c.fillStyle = shade(pal.mid, -0.25);
  c.beginPath();
  c.ellipse(0, 0, w * 0.055, h * 0.012, 0, 0, TAU);
  c.fill();
  box(c, -w * 0.008, -h * 0.28, w * 0.016, h * 0.28, w * 0.008, shade(pal.mid, -0.2));
  c.save();
  c.translate(0, -h * 0.28);
  c.rotate(nod);
  c.beginPath();
  c.moveTo(-w * 0.055, -h * 0.02);
  c.lineTo(w * 0.055, -h * 0.02);
  c.lineTo(w * 0.03, -h * 0.1);
  c.lineTo(-w * 0.03, -h * 0.1);
  c.closePath();
  c.fillStyle = pal.mid;
  c.fill();
  disc(c, 0, -h * 0.105, w * 0.006, MIDNIGHT.mustard);
  c.restore();
  c.restore();
  // The lamp's pool of light, flat and low.
  c.save();
  c.globalAlpha = 0.1;
  c.fillStyle = MIDNIGHT.mustard;
  c.beginPath();
  c.moveTo(lx, h * 0.6);
  c.lineTo(lx + w * 0.3, h * 0.98);
  c.lineTo(lx - w * 0.24, h * 0.98);
  c.closePath();
  c.fill();
  c.restore();

  // The glue bottle hiccups on every other bar.
  const hic = beat.bar % 2 === 0 ? beat.pulse : 0;
  const gx = w * 0.26;
  const gy = h * 0.94;
  c.save();
  c.translate(gx, gy);
  c.scale(1 + hic * 0.08, 1 - hic * 0.05);
  box(c, -w * 0.028, -h * 0.16, w * 0.056, h * 0.16, w * 0.018, pal.accent);
  box(c, -w * 0.016, -h * 0.2, w * 0.032, h * 0.05, w * 0.008, MIDNIGHT.cream);
  c.fillStyle = 'rgba(27,20,16,.25)';
  c.fillRect(-w * 0.02, -h * 0.11, w * 0.04, h * 0.006);
  c.restore();

  // The sharpener has teeth, and they grind on the beat.
  const sx = w * 0.42;
  const sy = h * 0.9;
  const grind = beat.pulse * 0.1;
  c.save();
  c.translate(sx, sy);
  box(c, -w * 0.045, -h * 0.09 - grind * h * 0.01, w * 0.09, h * 0.09, h * 0.012, shade(pal.sky, -0.4));
  c.fillStyle = MIDNIGHT.cream;
  const teeth = 6;
  for (let i = 0; i < teeth; i++) {
    const tx = -w * 0.032 + i * (w * 0.064 / (teeth - 1));
    c.beginPath();
    c.moveTo(tx - w * 0.006, -h * 0.09 + grind * h * 0.012);
    c.lineTo(tx, -h * 0.062 + grind * h * 0.012);
    c.lineTo(tx + w * 0.006, -h * 0.09 + grind * h * 0.012);
    c.closePath();
    c.fill();
  }
  disc(c, -w * 0.014, -h * 0.045, w * 0.0045, MIDNIGHT.ink);
  disc(c, w * 0.014, -h * 0.045, w * 0.0045, MIDNIGHT.ink);
  c.restore();
}

function matFront(c, w, h, pal) {
  // Ruler end, bottom left.
  c.save();
  c.translate(-w * 0.02, h * 0.9);
  c.rotate(-0.12);
  box(c, 0, 0, w * 0.26, h * 0.058, h * 0.012, MIDNIGHT.mustard);
  c.fillStyle = 'rgba(27,20,16,.55)';
  for (let i = 0; i < 10; i++) c.fillRect(w * 0.024 + i * w * 0.022, 0, Math.max(1, w * 0.002), i % 2 ? h * 0.016 : h * 0.028);
  c.fillStyle = shade(MIDNIGHT.mustard, -0.3);
  c.fillRect(0, h * 0.042, w * 0.26, h * 0.016);
  c.restore();
  // Rolled tape, bottom right.
  c.save();
  c.translate(w * 0.94, h * 0.92);
  disc(c, 0, 0, h * 0.072, MIDNIGHT.cream);
  disc(c, 0, 0, h * 0.036, shade(pal.floor, -0.1));
  c.restore();
}

/* ------------------------------------------------------------------ reel II — the pinboard */
function corkSky(c, w, h, pal) {
  c.fillStyle = pal.skyLow;
  c.fillRect(0, 0, w, h);
  c.fillStyle = pal.sky;
  c.fillRect(0, h * 0.12, w, h * 0.88);
  speckle(c, 0, h * 0.12, w, h * 0.88, 'rgba(90,54,24,.22)', 260, 0xc0c0, 1.9);
  speckle(c, 0, h * 0.12, w, h * 0.88, 'rgba(255,235,200,.10)', 160, 0x1a2b, 2.4);
  c.fillStyle = shade(pal.sky, -0.3);
  c.fillRect(0, 0, w, h * 0.12);
  c.fillStyle = pal.floor;
  c.fillRect(0, h * 0.92, w, h * 0.08);
}

function corkFar(c, w, h, pal) {
  // Cork hills, then a pinned sky of postcards.
  c.fillStyle = shade(pal.sky, -0.24);
  for (let i = 0; i < 3; i++) {
    const x = w * (0.04 + i * 0.34);
    const r = w * (0.2 + i * 0.03);
    c.beginPath();
    c.arc(x, h * 0.78, r, Math.PI, TAU);
    c.fill();
  }
  const rand = seeded(0x5eed);
  for (let i = 0; i < 5; i++) {
    const px = w * (0.08 + rand() * 0.84);
    const py = h * (0.14 + rand() * 0.3);
    const pw = w * 0.07;
    const ph = h * 0.09;
    c.save();
    c.translate(px, py);
    c.rotate((rand() - 0.5) * 0.4);
    box(c, 0, 0, pw, ph, 3, MIDNIGHT.cream);
    c.fillStyle = pal.mid;
    c.fillRect(pw * 0.12, ph * 0.16, pw * 0.76, ph * 0.46);
    c.fillStyle = shade(pal.mid, -0.3);
    c.fillRect(pw * 0.12, ph * 0.72, pw * 0.5, ph * 0.1);
    disc(c, pw * 0.5, ph * 0.06, pw * 0.05, MIDNIGHT.tomato);
    c.restore();
  }
}

function corkMid(c, w, h, pal, t) {
  const beat = beatAt(state.levelId, state.t);
  // Sticky notes that wave.
  for (let i = 0; i < 3; i++) {
    const x = w * (0.2 + i * 0.24);
    const y = h * (0.28 + (i % 2) * 0.06);
    const wave = Math.sin(t * 2 + i * 1.7) * 0.06;
    c.save();
    c.translate(x, y);
    c.rotate(wave);
    box(c, 0, 0, w * 0.085, h * 0.085, 2, i === 1 ? MIDNIGHT.mustard : i === 0 ? MIDNIGHT.rose : MIDNIGHT.cream);
    c.fillStyle = 'rgba(27,20,16,.28)';
    for (let k = 1; k <= 3; k++) c.fillRect(w * 0.012, h * 0.012 * k * 2, w * 0.055 - k * w * 0.006, Math.max(1, h * 0.005));
    c.restore();
  }
  // Pushpins that blink.
  for (let i = 0; i < 4; i++) {
    const x = w * (0.14 + i * 0.22);
    const y = h * 0.2;
    const blink = (Math.sin(t * 1.7 + i * 2.1) > 0.2) ? 1 : 0.45;
    c.save();
    c.globalAlpha = blink;
    disc(c, x, y, h * 0.014, i % 2 ? MIDNIGHT.tomato : MIDNIGHT.mustard);
    disc(c, x - h * 0.004, y - h * 0.004, h * 0.005, 'rgba(255,255,255,.7)');
    c.restore();
  }
  // Yarn telegraph poles, with the line sagging between them.
  const lineY = h * 0.52;
  c.strokeStyle = 'rgba(255,240,210,.35)';
  c.lineWidth = Math.max(1, h * 0.004);
  for (let i = 0; i < 3; i++) {
    const x0 = w * (0.05 + i * 0.33);
    const x1 = x0 + w * 0.3;
    c.beginPath();
    c.moveTo(x0, lineY);
    c.quadraticCurveTo((x0 + x1) / 2, lineY + h * 0.03 - beat.pulse * h * 0.012, x1, lineY);
    c.stroke();
  }
  c.fillStyle = shade(pal.sky, -0.45);
  for (let i = 0; i < 3; i++) {
    const x = w * (0.05 + i * 0.33);
    c.fillRect(x, lineY - h * 0.04, Math.max(2, w * 0.004), h * 0.12);
    c.fillRect(x - w * 0.012, lineY - h * 0.035, w * 0.028, Math.max(2, h * 0.006));
  }
}

function corkFront(c, w, h, pal) {
  // Two pushpins passing in the near corner: a head, a collar and a pin.
  for (const [x, dir, colour] of [[0.02, 1, MIDNIGHT.tomato], [0.98, -1, MIDNIGHT.mustard]]) {
    c.save();
    c.translate(w * x, h * 1.0);
    c.rotate(dir * 0.5);
    box(c, -w * 0.012, -h * 0.1, w * 0.024, h * 0.1, h * 0.006, shade(pal.sky, -0.45));
    c.fillStyle = colour;
    c.beginPath();
    c.ellipse(0, -h * 0.1, w * 0.026, h * 0.048, 0, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)';
    c.beginPath();
    c.ellipse(-w * 0.007, -h * 0.115, w * 0.007, h * 0.012, 0, 0, TAU);
    c.fill();
    c.restore();
  }
}

/* ------------------------------------------------------------------ reel III — the theatre */
function theatreSky(c, w, h, pal) {
  c.fillStyle = pal.skyLow;
  c.fillRect(0, 0, w, h);
  // A deep stage wash behind the curtains.
  c.fillStyle = shade(pal.sky, 0.06);
  c.beginPath();
  c.ellipse(w * 0.5, h * 0.42, w * 0.46, h * 0.5, 0, 0, TAU);
  c.fill();
  speckle(c, 0, 0, w, h, 'rgba(255,240,200,.05)', 70, 0x77aa);
  c.fillStyle = pal.floor;
  c.fillRect(0, h * 0.88, w, h * 0.12);
}

function theatreFar(c, w, h, pal) {
  // Red curtains either side, painted rooftops below them.
  for (const side of [0, 1]) {
    const x = side ? w * 0.82 : 0;
    const cw = w * 0.18;
    c.fillStyle = MIDNIGHT.tomato;
    c.fillRect(x, 0, cw, h);
    c.fillStyle = shade(MIDNIGHT.tomato, -0.28);
    for (let i = 1; i < 5; i++) c.fillRect(x + (cw / 5) * i, 0, Math.max(2, cw * 0.03), h);
    c.fillStyle = shade(MIDNIGHT.tomato, 0.12);
    c.fillRect(side ? x : x + cw - cw * 0.08, 0, cw * 0.08, h);
  }
  c.fillStyle = shade(pal.far, -0.22);
  for (let i = 0; i < 6; i++) {
    const bw = w * 0.09;
    const bh = h * (0.06 + ((i * 7) % 5) * 0.02);
    const bx = w * (0.2 + i * 0.11);
    c.fillRect(bx, h * 0.72 - bh, bw, bh);
    c.beginPath();
    c.moveTo(bx, h * 0.72 - bh);
    c.lineTo(bx + bw / 2, h * 0.72 - bh - h * 0.035);
    c.lineTo(bx + bw, h * 0.72 - bh);
    c.closePath();
    c.fill();
  }
  c.fillStyle = shade(MIDNIGHT.rose, 0.2);
  c.fillRect(0, h * 0.72, w, h * 0.016);
}

function theatreMid(c, w, h, pal, t) {
  const beat = beatAt(state.levelId, state.t);
  // The cardboard moon on a string.
  const mx = w * 0.5;
  const my = h * 0.24 + Math.sin(t * 0.9) * h * 0.01;
  c.strokeStyle = 'rgba(243,227,188,.35)';
  c.lineWidth = Math.max(1, h * 0.003);
  c.beginPath(); c.moveTo(mx, 0); c.lineTo(mx, my - h * 0.07); c.stroke();
  disc(c, mx, my, h * 0.085, MIDNIGHT.mustard);
  disc(c, mx - h * 0.026, my - h * 0.012, h * 0.016, shade(MIDNIGHT.mustard, -0.25));
  c.strokeStyle = shade(MIDNIGHT.mustard, -0.4);
  c.lineWidth = Math.max(1, h * 0.004);
  c.beginPath();
  c.arc(mx, my + h * 0.02, h * 0.03, Math.PI * 0.15, Math.PI * 0.85);
  c.stroke();
  // The thimble audience: they bob on the beat.
  const rowY = h * 0.84;
  for (let i = 0; i < 9; i++) {
    const x = w * (0.22 + i * 0.07);
    const bob = beat.pulse * h * 0.012;
    const th = h * 0.05;
    c.fillStyle = i % 2 ? shade(MIDNIGHT.cream, -0.18) : MIDNIGHT.cream;
    c.beginPath();
    c.moveTo(x - th * 0.32, rowY - bob);
    c.quadraticCurveTo(x, rowY - th * 1.5 - bob, x + th * 0.32, rowY - bob);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(27,20,16,.3)';
    for (let k = 0; k < 3; k++) c.fillRect(x - th * 0.22 + k * th * 0.2, rowY - th * 0.45 - bob, Math.max(1, th * 0.06), th * 0.3);
  }
}

function theatreFront(c, w, h, pal) {
  // Two thimble heads in the near corners, dark and out of focus.
  for (const side of [0, 1]) {
    const x = side ? w * 0.995 : w * 0.005;
    const y = h * 1.02;
    c.fillStyle = shade(pal.skyLow, -0.35);
    c.beginPath();
    c.ellipse(x, y, h * 0.2, h * 0.24, 0, Math.PI, TAU);
    c.fill();
    c.fillStyle = shade(pal.skyLow, -0.5);
    c.beginPath();
    c.ellipse(x + (side ? -1 : 1) * h * 0.06, y - h * 0.14, h * 0.03, h * 0.045, 0, 0, TAU);
    c.fill();
  }
}

/* ------------------------------------------------------------------ reel IV — the drafting table */
function blueprintSky(c, w, h, pal) {
  c.fillStyle = pal.sky;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.09)';
  c.lineWidth = 1;
  const step = Math.max(18, h * 0.06);
  for (let x = 0; x < w; x += step) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
  for (let y = 0; y < h; y += step) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
  c.fillStyle = pal.floor;
  c.fillRect(0, h * 0.88, w, h * 0.12);
}

function blueprintFar(c, w, h, pal) {
  // A city drawn in white lines, still being drawn: the drawn part is solid, the rest is faint.
  const rand = seeded(0x0b1e);
  for (let i = 0; i < 7; i++) {
    const bw = w * (0.06 + rand() * 0.05);
    const bh = h * (0.12 + rand() * 0.22);
    const bx = w * (0.04 + i * 0.14);
    const by = h * 0.82 - bh;
    c.strokeStyle = 'rgba(255,255,255,.42)';
    c.lineWidth = Math.max(1.2, h * 0.004);
    c.strokeRect(bx, by, bw, bh);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx + bw / 2, by - h * 0.05);
    c.lineTo(bx + bw, by);
    c.stroke();
    for (let k = 1; k < 4; k++) {
      c.beginPath();
      c.moveTo(bx, by + (bh / 4) * k);
      c.lineTo(bx + bw, by + (bh / 4) * k);
      c.stroke();
    }
  }
  c.strokeStyle = 'rgba(255,255,255,.14)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, h * 0.5); c.lineTo(w, h * 0.22);
  c.stroke();
}

function blueprintMid(c, w, h, pal, t) {
  const beat = beatAt(state.levelId, state.t);
  // The protractor sun rises and sets once a bar.
  const rise = (beat.bar % 4) / 3;
  const sunY = h * (0.56 - rise * 0.12);
  const sx = w * 0.8;
  c.save();
  c.globalAlpha = 0.85;
  c.fillStyle = MIDNIGHT.mustard;
  c.beginPath();
  c.arc(sx, sunY, h * 0.07, Math.PI, TAU);
  c.fill();
  c.strokeStyle = 'rgba(27,20,16,.5)';
  c.lineWidth = Math.max(1, h * 0.003);
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    c.beginPath();
    c.moveTo(sx + Math.cos(a) * h * 0.07, sunY + Math.sin(a) * h * 0.07);
    c.lineTo(sx + Math.cos(a) * h * 0.055, sunY + Math.sin(a) * h * 0.055);
    c.stroke();
  }
  c.restore();
  // Two gears turning against each other.
  for (const [gx, gy, gr, dir] of [[w * 0.16, h * 0.72, h * 0.08, 1], [w * 0.26, h * 0.8, h * 0.055, -1]]) {
    const spin = t * 0.5 * dir;
    c.save();
    c.translate(gx, gy);
    c.rotate(spin);
    c.fillStyle = shade(pal.far, -0.2);
    disc(c, 0, 0, gr, shade(pal.far, -0.2));
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i / 8) * TAU);
      c.fillRect(-gr * 0.14, -gr * 1.22, gr * 0.28, gr * 0.3);
      c.restore();
    }
    disc(c, 0, 0, gr * 0.34, pal.sky);
    c.restore();
  }
  // The drawing head: a bright nib travelling the skyline, leaving the city behind.
  const head = (t * 0.22) % 1;
  const hx = w * (0.04 + head * 0.92);
  c.strokeStyle = 'rgba(255,255,255,.85)';
  c.lineWidth = Math.max(1.6, h * 0.005);
  c.beginPath();
  c.moveTo(hx, h * 0.2);
  c.lineTo(hx, h * 0.62);
  c.stroke();
  disc(c, hx, h * 0.62, h * 0.009, MIDNIGHT.mustard);
}

function blueprintFront(c, w, h, pal) {
  // T-square edge across the bottom left, dark and near.
  c.save();
  c.translate(-w * 0.04, h * 0.93);
  c.rotate(-0.06);
  c.fillStyle = shade(pal.far, -0.55);
  c.fillRect(0, 0, w * 0.4, h * 0.05);
  c.fillStyle = shade(pal.far, -0.2);
  c.fillRect(0, 0, w * 0.4, h * 0.012);
  c.fillStyle = shade(pal.far, -0.55);
  c.fillRect(w * 0.22, -h * 0.16, w * 0.035, h * 0.16);
  c.restore();
}

/* ------------------------------------------------------------------ reel V — the junk drawer */
function drawerSky(c, w, h, pal) {
  c.fillStyle = pal.skyLow;
  c.fillRect(0, 0, w, h);
  c.fillStyle = pal.sky;
  c.fillRect(0, 0, w, h * 0.9);
  // Wood grain.
  const rand = seeded(0x6a11);
  for (let i = 0; i < 26; i++) {
    const y = h * (0.04 + rand() * 0.82);
    c.strokeStyle = `rgba(60,32,14,${(0.08 + rand() * 0.1).toFixed(2)})`;
    c.lineWidth = 1 + rand() * 2;
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(w * 0.3, y + h * 0.02, w * 0.6, y - h * 0.02, w, y + h * 0.005);
    c.stroke();
  }
  // One huge keyhole.
  const kx = w * 0.5;
  const ky = h * 0.42;
  c.fillStyle = shade(pal.skyLow, -0.45);
  disc(c, kx, ky, h * 0.055, shade(pal.skyLow, -0.45));
  c.beginPath();
  c.moveTo(kx - h * 0.018, ky + h * 0.03);
  c.lineTo(kx - h * 0.032, ky + h * 0.14);
  c.lineTo(kx + h * 0.032, ky + h * 0.14);
  c.lineTo(kx + h * 0.018, ky + h * 0.03);
  c.closePath();
  c.fill();
  c.fillStyle = pal.floor;
  c.fillRect(0, h * 0.9, w, h * 0.1);
}

function drawerFar(c, w, h, pal) {
  // The drawer's back rail and two screw heads.
  c.fillStyle = shade(pal.sky, -0.22);
  c.fillRect(0, h * 0.74, w, h * 0.05);
  for (const x of [w * 0.22, w * 0.78]) {
    disc(c, x, h * 0.12, h * 0.02, shade(pal.sky, -0.3));
    c.strokeStyle = 'rgba(27,20,16,.35)';
    c.lineWidth = Math.max(1, h * 0.004);
    c.beginPath();
    c.moveTo(x - h * 0.01, h * 0.12);
    c.lineTo(x + h * 0.01, h * 0.12);
    c.stroke();
  }
}

function drawerMid(c, w, h, pal, t) {
  const beat = beatAt(state.levelId, state.t);
  // Buttons dancing on the beat.
  const colours = [MIDNIGHT.tomato, MIDNIGHT.mustard, MIDNIGHT.teal, MIDNIGHT.rose];
  for (let i = 0; i < 4; i++) {
    const x = w * (0.2 + i * 0.2);
    const hop = Math.max(0, Math.sin(t * 4 + i * 1.3)) * h * 0.03 * (0.4 + beat.pulse);
    disc(c, x, h * 0.88 - hop, h * 0.05, colours[i]);
    disc(c, x - h * 0.014, h * 0.88 - hop, h * 0.007, shade(colours[i], -0.5));
    disc(c, x + h * 0.014, h * 0.88 - hop, h * 0.007, shade(colours[i], -0.5));
    c.strokeStyle = shade(colours[i], -0.25);
    c.lineWidth = Math.max(1, h * 0.003);
    c.beginPath();
    c.arc(x, h * 0.88 - hop, h * 0.036, 0, TAU);
    c.stroke();
  }
  // The battery yawns once a bar.
  const yawn = beat.bar % 2 === 0 ? Math.max(0, Math.sin(beat.phase * Math.PI)) : 0;
  const bx = w * 0.72;
  const by = h * 0.86;
  box(c, bx, by, w * 0.13, h * 0.075, h * 0.01, '#2F7D72');
  box(c, bx + w * 0.13, by + h * 0.024, w * 0.01, h * 0.026, 2, MIDNIGHT.mustard);
  box(c, bx + w * 0.016, by + h * 0.014, w * 0.016, h * 0.046, 2, 'rgba(255,255,255,.35)');
  c.fillStyle = shade('#2F7D72', -0.55);
  c.beginPath();
  c.ellipse(bx + w * 0.07, by + h * 0.014, w * 0.016, h * 0.005 + yawn * h * 0.015, 0, 0, TAU);
  c.fill();
  // A rubber band twangs across the middle.
  const twang = Math.sin(t * 3.2) * h * 0.012;
  c.strokeStyle = shade(MIDNIGHT.rose, -0.25);
  c.lineWidth = Math.max(3, h * 0.01);
  c.beginPath();
  c.moveTo(w * 0.06, h * 0.4);
  c.quadraticCurveTo(w * 0.3, h * 0.58 + twang, w * 0.54, h * 0.42);
  c.stroke();
}

function drawerFront(c, w, h, pal) {
  // Spools in the near corners.
  for (const side of [0, 1]) {
    const x = side ? w * 0.9 : w * 0.1;
    c.save();
    c.translate(x, h * 0.99);
    c.fillStyle = shade(pal.sky, -0.4);
    c.beginPath();
    c.roundRect(-w * 0.05, -h * 0.12, w * 0.1, h * 0.12, h * 0.01);
    c.fill();
    c.fillStyle = shade(MIDNIGHT.mustard, -0.25);
    c.fillRect(-w * 0.06, -h * 0.13, w * 0.12, h * 0.022);
    c.fillRect(-w * 0.06, -h * 0.02, w * 0.12, h * 0.022);
    c.fillStyle = MIDNIGHT.rose;
    c.fillRect(-w * 0.045, -h * 0.1, w * 0.09, h * 0.075);
    c.restore();
  }
}

/* ------------------------------------------------------------------ reel VI — under the lamp */
function lampSky(c, w, h, pal) {
  c.fillStyle = '#0B0908';
  c.fillRect(0, 0, w, h);
  // One cone of lamp light, flat.
  c.save();
  c.globalAlpha = 0.1;
  c.fillStyle = MIDNIGHT.cream;
  c.beginPath();
  c.moveTo(w * 0.42, 0);
  c.lineTo(w * 0.68, 0);
  c.lineTo(w * 0.96, h);
  c.lineTo(w * 0.12, h);
  c.closePath();
  c.fill();
  c.restore();
  c.fillStyle = pal.floor;
  c.fillRect(0, h * 0.93, w, h * 0.07);
}

function lampFar(c, w, h, pal) {
  // The desk edge catching the lamp.
  c.fillStyle = 'rgba(243,227,188,.06)';
  c.fillRect(0, h * 0.62, w, h * 0.03);
}

function lampMid(c, w, h, pal, t) {
  const beat = beatAt(state.levelId, state.t);
  // The projector: body, two spinning reels, and the beam.
  const px = w * 0.16;
  const py = h * 0.72;
  c.save();
  c.globalAlpha = 0.07;
  c.fillStyle = MIDNIGHT.cream;
  c.beginPath();
  c.moveTo(px + w * 0.12, py + h * 0.02);
  c.lineTo(w * 1.02, h * 0.2);
  c.lineTo(w * 1.02, h * 0.95);
  c.lineTo(px + w * 0.12, py + h * 0.12);
  c.closePath();
  c.fill();
  c.restore();
  box(c, px, py, w * 0.2, h * 0.15, h * 0.012, shade(MIDNIGHT.ink, 0.26));
  // The lens ring, flat and pale.
  disc(c, px + w * 0.2, py + h * 0.075, h * 0.035, shade(MIDNIGHT.ink, 0.45));
  for (const [dx, dy, r] of [[0.055, -0.075, 0.075], [0.15, -0.07, 0.05]]) {
    const cx = px + w * dx;
    const cy = py + h * dy;
    c.save();
    c.translate(cx, cy);
    c.rotate(t * (dy < 0 ? 2.2 : 3.1));
    disc(c, 0, 0, h * r, shade(MIDNIGHT.ink, 0.45));
    c.fillStyle = shade(MIDNIGHT.ink, 0.1);
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i / 6) * TAU);
      c.fillRect(-h * 0.006, -h * r * 0.9, h * 0.012, h * r * 0.7);
      c.restore();
    }
    disc(c, 0, 0, h * r * 0.22, shade(MIDNIGHT.ink, 0.15));
    c.restore();
  }
  // A strip of film hanging from the ceiling, curling on the beat.
  for (let s = 0; s < 2; s++) {
    const x0 = w * (0.62 + s * 0.16);
    const sway = Math.sin(t * 1.1 + s) * h * 0.012 + beat.pulse * h * 0.006;
    c.fillStyle = 'rgba(243,227,188,.16)';
    c.beginPath();
    c.moveTo(x0, 0);
    c.quadraticCurveTo(x0 + sway, h * 0.22, x0 + sway * 1.6, h * 0.46);
    c.lineTo(x0 + sway * 1.6 + w * 0.035, h * 0.46);
    c.quadraticCurveTo(x0 + sway + w * 0.035, h * 0.22, x0 + w * 0.035, 0);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(11,9,8,.55)';
    for (let i = 0; i < 5; i++) {
      const yy = h * (0.06 + i * 0.075);
      c.fillRect(x0 + sway * (i / 5) + w * 0.012, yy, w * 0.006, h * 0.012);
      c.fillRect(x0 + sway * (i / 5) + w * 0.022, yy, w * 0.006, h * 0.012);
    }
  }
}

function lampFront(c, w, h, pal) {
  // The pencil case, open, in the near corner.
  c.save();
  c.translate(w * 0.98, h * 1.02);
  c.rotate(-0.08);
  c.fillStyle = '#0A0807';
  c.beginPath();
  c.roundRect(-w * 0.26, -h * 0.16, w * 0.26, h * 0.16, h * 0.02);
  c.fill();
  c.fillStyle = '#171210';
  c.beginPath();
  c.roundRect(-w * 0.25, -h * 0.3, w * 0.24, h * 0.16, h * 0.02);
  c.fill();
  c.restore();
}

/* ------------------------------------------------------------------ the table */
const ART = {
  1: { sky: matSky, far: matFar, mid: matMid, front: matFront },
  2: { sky: corkSky, far: corkFar, mid: corkMid, front: corkFront },
  3: { sky: theatreSky, far: theatreFar, mid: theatreMid, front: theatreFront },
  4: { sky: blueprintSky, far: blueprintFar, mid: blueprintMid, front: blueprintFront },
  5: { sky: drawerSky, far: drawerFar, mid: drawerMid, front: drawerFront },
  6: { sky: lampSky, far: lampFar, mid: lampMid, front: lampFront },
};

// The module-level state the mid props read (they are plain functions for compactness).
const state = { t: 0, levelId: 1, reduce: false, camera: { x: 0, y: 0 }, w: 0, h: 0 };

export function createBackdrop() {
  const caches = new Map();

  function cached(kind, w, h, pal, art) {
    const slack = kind === 'front' ? 0 : Math.ceil(w * 0.12) * 2;
    const cw = w + slack;
    const key = `${kind}|${state.levelId}|${w}x${h}`;
    let hit = caches.get(key);
    if (hit) return hit;
    const cv = makeCanvas(cw, h);
    if (!cv) return null;
    const c = cv.getContext('2d');
    art[kind](c, cv.width, cv.height, pal);
    caches.set(key, cv);
    // Six reels × three layers is plenty; drop the oldest when a level changes a lot.
    if (caches.size > 18) caches.delete(caches.keys().next().value);
    return cv;
  }

  function layerOffset(factor, w, tPx) {
    // Move against the camera: far layers barely move, the near layer overtakes the board.
    const cam = state.camera || { x: 0 };
    const raw = -(cam.x || 0) * tPx * (1 - factor);
    const slack = w * 0.12;
    return clamp(raw, -slack, slack);
  }

  return {
    update(dt, info) {
      state.t += clamp(dt || 0, 0, 0.1);
      if (info) {
        if (Number.isFinite(info.levelId)) state.levelId = info.levelId;
        state.reduce = !!info.reduceMotion;
        if (info.camera) state.camera = info.camera;
      }
    },

    // Everything behind play: sky, far silhouettes, then the living mid props.
    drawBack({ ctx, t, camera, levelId, reduceMotion }) {
      if (!ctx) return;
      const w = ctx.canvas ? ctx.canvas.width : 0;
      const h = ctx.canvas ? ctx.canvas.height : 0;
      if (!w || !h) return;
      if (Number.isFinite(levelId)) state.levelId = levelId;
      if (camera) state.camera = camera;
      if (Number.isFinite(t)) state.time = t;
      const pal = reelPalette(state.levelId);
      const art = ART[reelIdOf(state.levelId)] || ART[1];
      const tPx = Number.isFinite(t) ? t : 1;

      ctx.save();
      const slack = Math.ceil(w * 0.12);
      const sky = cached('sky', w, h, pal, art);
      if (sky) ctx.drawImage(sky, -slack + layerOffset(PARALLAX.sky, w, tPx), 0, sky.width, h);
      const far = cached('far', w, h, pal, art);
      if (far) ctx.drawImage(far, -slack + layerOffset(PARALLAX.far, w, tPx), 0, far.width, h);
      // Mid props: alive, and they squash 4% on every beat.
      const squash = state.reduce ? 1 : 1 - beatAt(state.levelId, state.t).pulse * 0.04;
      ctx.save();
      ctx.translate(layerOffset(PARALLAX.mid, w, tPx), h);
      ctx.scale(1 + (1 - squash) * 0.5, squash);
      ctx.translate(0, -h);
      art.mid(ctx, w, h, pal, state.t);
      ctx.restore();
      ctx.restore();
    },

    // The near silhouette in the two bottom corners, moving faster than the board.
    drawFront({ ctx, t, camera }) {
      if (!ctx) return;
      const w = ctx.canvas ? ctx.canvas.width : 0;
      const h = ctx.canvas ? ctx.canvas.height : 0;
      if (!w || !h) return;
      if (camera) state.camera = camera;
      const pal = reelPalette(state.levelId);
      const art = ART[reelIdOf(state.levelId)] || ART[1];
      const front = cached('front', w, h, pal, art);
      if (!front) return;
      const tPx = Number.isFinite(t) ? t : 1;
      ctx.save();
      ctx.drawImage(front, layerOffset(PARALLAX.front, w, tPx), 0, w, h);
      ctx.restore();
    },

    // A landing rings the reel once. Flat ring, palette colours, never a blur.
    drawRipples({ ctx, ox, oy, t, ripples }) {
      if (!ctx || !ripples || !ripples.length) return;
      const pal = reelPalette(state.levelId);
      ctx.save();
      for (const r of ripples) {
        const u = clamp01(1 - r.life / r.max);
        ctx.globalAlpha = (1 - u) * 0.16;
        ctx.strokeStyle = pal.far;
        ctx.lineWidth = Math.max(1.5, t * 0.04);
        ctx.beginPath();
        ctx.ellipse(ox + r.x * t, oy + r.y * t, t * 0.4 + u * t * 1.6, t * 0.16 + u * t * 0.5, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    },

    // For previews and tests.
    debug() {
      return { levelId: state.levelId, t: state.t, reduce: state.reduce, caches: caches.size };
    },
  };
}
