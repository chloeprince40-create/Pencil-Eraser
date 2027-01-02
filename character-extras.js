// character-extras.js — the trail, the dances and the supporting cast.
import { MIDNIGHT } from './theme.js';
import { TAU, INK, PAPER, facet, inked, detailLine, shadeRight } from './character-kit.js';
import { drawCharacter } from './characters.js';

/* ------------------------------------------------------------------ §5: trail, ghost and dance */
// The trail sits behind the character, in its own local space, so it leaves with it and never needs
// state: every puff's age is a function of the clock and its index.
export const TRAIL_STYLES = Object.freeze(['dust', 'notes', 'stars', 'planes', 'filmstrip']);

export function drawTrail(c, kind, look, time = 0, opts = {}) {
  const style = (look && look.trail) || 'dust';
  if (style === 'dust' && opts.quiet) return;     // dust is the free default: keep it out of stills
  const detail = opts.detail || 2;
  const puffs = 4;
  for (let i = 0; i < puffs; i++) {
    const age = ((time * 1.5 + i * 0.24) % 1);
    const x = -20 - i * 12 - age * 8;
    const y = -9 - (i % 2) * 7 - Math.sin(age * Math.PI) * 5;
    const size = 3.2 * (1 - age * 0.55);
    const alpha = (1 - age) * (style === 'dust' ? 0.28 : 0.7);
    c.save();
    c.globalAlpha *= alpha;
    if (style === 'notes') {
      noteGlyph(c, x, y, size * 1.6);
    } else if (style === 'stars') {
      starGlyph(c, x, y, size * 1.7);
    } else if (style === 'planes') {
      // A paper plane: two folded triangles.
      c.fillStyle = '#F2EFE6';
      c.strokeStyle = INK; c.lineWidth = Math.max(1.2, size * 0.35);
      c.beginPath();
      c.moveTo(x - size * 2, y + size);
      c.lineTo(x + size * 2.4, y - size * 0.4);
      c.lineTo(x + size * 0.2, y + size * 0.5);
      c.closePath();
      c.fill(); c.stroke();
      c.beginPath();
      c.moveTo(x + size * 2.4, y - size * 0.4);
      c.lineTo(x + size * 0.2, y + size * 0.5);
      c.lineTo(x + size * 0.6, y + size * 1.8);
      c.closePath();
      c.fillStyle = '#D8D2C4';
      c.fill();
    } else if (style === 'filmstrip') {
      c.fillStyle = '#2C3446';
      c.strokeStyle = '#E9B84A'; c.lineWidth = Math.max(1, size * 0.25);
      c.beginPath();
      c.roundRect(x - size * 2.2, y - size * 1.4, size * 4.4, size * 2.8, 1.6);
      c.fill(); c.stroke();
      c.fillStyle = 'rgba(246,235,210,.85)';
      for (let k = 0; k < 3; k++) c.fillRect(x - size * 1.7 + k * size * 1.3, y - size * 0.9, size * 0.5, size * 0.5);
    } else {
      facet(c, (q) => q.arc(x, y, size, 0, TAU), '#E7D6B4');
    }
    c.restore();
  }
}

function noteGlyph(c, x, y, r) {
  c.fillStyle = INK;
  c.beginPath(); c.ellipse(x, y + r * 0.6, r * 0.7, r * 0.52, -0.4, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1.2, r * 0.34);
  c.beginPath(); c.moveTo(x + r * 0.6, y + r * 0.5); c.lineTo(x + r * 0.6, y - r * 1.2); c.stroke();
  c.beginPath(); c.moveTo(x + r * 0.6, y - r * 1.2); c.quadraticCurveTo(x + r * 1.5, y - r, x + r * 1.4, y + r * 0.2); c.stroke();
}

function starGlyph(c, x, y, r) {
  c.fillStyle = '#E9B84A';
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.22);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fill(); c.stroke();
}

// The ghost that floats up on a death, with whatever §5 says it rides: a halo, a boat, a balloon or
// a very small Blot. `t` is seconds since the death, so the phone and the TV share one call.

export function drawGhostSprite(c, kind, look, t = 0, opts = {}) {
  const style = (look && look.ghost) || 'angel';
  const rise = Math.min(1, Math.max(0, t / 0.5));
  const sway = Math.sin(t * 6) * 3;
  c.save();
  c.translate(0, -rise * 46);
  c.globalAlpha *= 0.85;
  if (style === 'angel') {
    c.save();
    c.globalAlpha *= 0.9;
    for (const side of [-1, 1]) {
      c.fillStyle = '#F7F4EC';
      c.strokeStyle = INK; c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(side * 8, -60);
      c.quadraticCurveTo(side * 34, -84 + sway, side * 24, -46);
      c.quadraticCurveTo(side * 18, -54, side * 8, -60);
      c.closePath(); c.fill(); c.stroke();
    }
    c.strokeStyle = '#E9B84A'; c.lineWidth = 3.4;
    c.beginPath(); c.arc(0, -104, 9, 0, TAU); c.stroke();
    c.restore();
  } else if (style === 'boat') {
    // A paper boat under the ghost, riding the air.
    c.save();
    c.translate(0, 2 + Math.sin(t * 4) * 3);
    c.fillStyle = '#F7F4EC'; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.lineTo(13, 12); c.lineTo(-13, 12); c.closePath();
    c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -20); c.lineTo(15, -2); c.lineTo(-7, -2); c.closePath(); c.fill(); c.stroke();
    c.restore();
  } else if (style === 'balloon') {
    c.save();
    c.strokeStyle = INK; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, -96); c.quadraticCurveTo(6, -86, 0, -76); c.stroke();
    c.fillStyle = '#F18CA5'; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(0, -110, 13, 16, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();
  } else if (style === 'blot') {
    // A pocket-sized Blot, inked and pleased with itself.
    c.save();
    c.translate(0, 4 + Math.sin(t * 5) * 2);
    c.fillStyle = '#1B1410';
    c.beginPath();
    c.ellipse(0, 0, 22, 14, 0, 0, TAU);
    c.ellipse(-14, -8, 9, 8, 0, 0, TAU);
    c.ellipse(12, -10, 10, 8, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#FFFFFF';
    for (const dx of [-7, 6]) { c.beginPath(); c.arc(dx, -4, 2.6, 0, TAU); c.fill(); }
    c.restore();
  }
  drawCharacter(c, kind, look, { expression: 'happy', ghost: 0.7, armLift: 0.5, mouth: 'smile' }, {
    ...opts, time: t,
  });
  c.restore();
}

// §5 dance: five celebrations, each a pose you can hold for as long as you like. `t` is seconds, and

export const DANCE_STYLES = Object.freeze(['highfive', 'tap', 'conga', 'hattoss', 'bow']);

export function dancePose(style, t = 0) {
  const beat = Math.sin(t * 7);
  switch (style) {
    case 'tap': {
      const phase = t * 9;
      return {
        expression: 'cheer', mouth: 'grin', lean: Math.sin(phase * 0.5) * 0.1,
        footL: Math.max(0, Math.sin(phase)) * 6, footR: Math.max(0, Math.sin(phase + Math.PI)) * 6,
        armLift: 0.3 + 0.1 * beat, bodyY: -Math.abs(Math.sin(phase)) * 3, stepPhase: phase, walk: 0.2,
      };
    }
    case 'conga': {
      const phase = t * 5;
      return {
        expression: 'cheer', mouth: 'smile', lean: Math.sin(phase) * 0.16,
        handRx: 30 + Math.sin(phase) * 8, handRy: -40 + Math.cos(phase) * 6,
        handLx: -26, handLy: -8, bodyY: -Math.abs(Math.sin(phase * 2)) * 4,
        footL: Math.max(0, Math.sin(phase * 2)) * 5, footR: Math.max(0, -Math.sin(phase * 2)) * 5,
      };
    }
    case 'hattoss': {
      const phase = (t * 1.4) % 1;
      const up = phase < 0.45 ? phase / 0.45 : Math.max(0, 1 - (phase - 0.45) / 0.55);
      return {
        expression: 'cheer', mouth: 'o', armLift: 0.35 + up * 0.65, bodyY: -up * 8,
        lean: -up * 0.08, handRx: 26 + up * 6, handRy: -46 - up * 26,
      };
    }
    case 'bow': {
      const phase = (t * 0.8) % 1;
      const dip = phase < 0.5 ? phase / 0.5 : Math.max(0, 1 - (phase - 0.5) / 0.5);
      return {
        expression: 'happy', mouth: 'smile', lean: dip * 0.5 * 60, bodyY: dip * 6,
        handLx: -20, handLy: 10 - dip * 6, handRx: 20, handRy: 10 - dip * 6,
      };
    }
    default:
      // The high five: both hands up on the beat, a hop underneath.
      return {
        expression: 'cheer', mouth: 'grin', armLift: 0.55 + Math.max(0, beat) * 0.45,
        bodyY: -Math.max(0, beat) * 9, lean: -Math.max(0, beat) * 0.06,
        handLx: -24 - Math.max(0, beat) * 6, handLy: -42 - Math.max(0, beat) * 14,
        handRx: 24 + Math.max(0, beat) * 6, handRy: -42 - Math.max(0, beat) * 14,
      };
  }
}


/* ------------------------------------------------------------------ the supporting cast (spec §3) */
// Sharp: a grumpy newsboy sharpener — a mint disc with a cap and a blade slot.
export function drawSharp(ctx, x, y, size, a = {}, opts = {}) {
  const s = size / 100;
  const time = opts.time || 0;
  const detail = opts.detail || 3;
  const reduce = !!(opts.reduceMotion || opts.reduce);
  ctx.save();
  ctx.translate(x, y + (reduce ? 0 : Math.sin(time * 1.4) * 1.4));
  ctx.scale(s, s);
  ctx.globalAlpha = 0.18;
  facet(ctx, (q) => q.ellipse(0, 2, 40, 6, 0, 0, TAU), INK);
  ctx.globalAlpha = 1;
  // Body: a fat mint disc with an ink rim.
  inked(ctx, (q) => q.arc(0, -46, 38, 0, TAU), '#4F9E8C');
  shadeRight(ctx, (q) => q.arc(0, -46, 38, 0, TAU), '#37776A', 12, -84, -8);
  // The blade slot and a brass screw.
  facet(ctx, (q) => q.roundRect(-16, -54, 30, 7, 3.5), '#243B36');
  facet(ctx, (q) => q.arc(20, -60, 5, 0, TAU), MIDNIGHT.brass);
  // Newsboy cap.
  inked(ctx, (q) => {
    q.moveTo(-28, -78);
    q.quadraticCurveTo(-24, -100, 0, -98);
    q.quadraticCurveTo(26, -96, 27, -76);
    q.closePath();
  }, '#5E3A63');
  facet(ctx, (q) => q.roundRect(-30, -80, 60, 7, 3.5), '#4A2C4F');
  // Grumpy face: flat eyes and a down mouth.
  for (const side of [-1, 1]) {
    facet(ctx, (q) => q.ellipse(side * 11, -56, 4, 6, 0, 0, TAU), INK);
    detailLine(ctx, (q) => {
      q.moveTo(side * 11 - 7, -66 + side * 2);
      q.lineTo(side * 11 + 7, -64 - side * 2);
    }, 3.4);
  }
  detailLine(ctx, (q) => {
    q.moveTo(-8, -34);
    q.quadraticCurveTo(0, -40, 8, -34);
  }, 3.2);
  ctx.restore();
}

// Dot: the usher who hands out the title card — a cream ticket roll with a cap and a torch.
export function drawDot(ctx, x, y, size, a = {}, opts = {}) {
  const s = size / 100;
  const time = opts.time || 0;
  const reduce = !!(opts.reduceMotion || opts.reduce);
  const hop = reduce ? 0 : Math.max(0, Math.sin(time * 3));
  ctx.save();
  ctx.translate(x, y - hop * size * 0.08);
  ctx.scale(s, s);
  ctx.globalAlpha = 0.18;
  facet(ctx, (q) => q.ellipse(0, 18, 34, 6, 0, 0, TAU), INK);
  ctx.globalAlpha = 1;
  // Torch beam: a flat mustard wedge, then the torch body.
  ctx.save();
  ctx.globalAlpha = 0.3;
  facet(ctx, (q) => {
    q.moveTo(-52, -54);
    q.lineTo(-96, -78);
    q.lineTo(-96, -34);
    q.closePath();
  }, MIDNIGHT.mustard);
  ctx.restore();
  inked(ctx, (q) => q.roundRect(-58, -58, 20, 12, 5), '#6E6878', 3);
  // Cream ticket body with a torn bottom edge.
  inked(ctx, (q) => {
    q.moveTo(-22, -62);
    q.quadraticCurveTo(-24, -84, 0, -84);
    q.quadraticCurveTo(24, -84, 22, -62);
    q.lineTo(20, 12);
    q.lineTo(12, 18);
    q.lineTo(2, 12);
    q.lineTo(-8, 18);
    q.lineTo(-16, 12);
    q.lineTo(-20, 4);
    q.closePath();
  }, MIDNIGHT.cream);
  // Usher cap.
  inked(ctx, (q) => q.roundRect(-18, -88, 36, 10, 4), '#2F7D72');
  facet(ctx, (q) => q.roundRect(-20, -82, 40, 6, 3), '#245F57');
  // Face.
  for (const side of [-1, 1]) {
    inked(ctx, (q) => q.ellipse(side * 8, -66, 5, 7, 0, 0, TAU), PAPER, 3);
    facet(ctx, (q) => q.ellipse(side * 8, -65, 2.4, 4, 0, 0, TAU), INK);
  }
  detailLine(ctx, (q) => {
    q.moveTo(-5, -52);
    q.quadraticCurveTo(0, -47, 5, -52);
  }, 2.8);
  ctx.restore();
}
