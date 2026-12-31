// backdrop.js — the desk around the sheet.
//
// The Long Desk rule (spec §5): the only lines on screen are the ones the players draw. So the
// background is not a manuscript of drifting diagrams; it is the region's own props, sitting on
// the surface at low contrast, and a loose paper fragment that crosses in front of play without
// ever hiding it. Everything is flat cut card: one face, one darker edge, one soft shadow.
//
// API is unchanged for app.js:
//   createBackdrop() -> { drawBack(ctx args), drawFront(ctx args), drawRipples(ctx args) }
import { chapterLook, regionOf, worldOfLevel, WORLDS } from './worlds.js';
import { COLORS } from './theme.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function shade(colour, amount) {
  const v = (colour || '#000000').replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
  const target = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  return '#' + ch.map((n) => Math.max(0, Math.min(255, Math.round(n + (target - n) * k))).toString(16).padStart(2, '0')).join('');
}

// One far prop, drawn in the page's own palette. Small, flat, no outline.
function paintProp(c, name, x, y, s, face, light) {
  switch (name) {
    case 'ruler':
    case 'sheet':
      c.fillStyle = face;
      c.beginPath(); c.roundRect(x, y, s * 3.2, s * 0.7, s * 0.12); c.fill();
      c.fillStyle = light;
      for (let i = 0; i < 12; i++) c.fillRect(x + s * 0.18 + i * s * 0.24, y, s * 0.04, i % 2 ? s * 0.2 : s * 0.34);
      break;
    case 'glue':
    case 'twine':
      c.fillStyle = face;
      c.beginPath(); c.roundRect(x, y, s * 2.2, s * 0.8, s * 0.2); c.fill();
      c.fillStyle = light;
      c.beginPath(); c.roundRect(x, y + s * 0.46, s * 2.2, s * 0.16, s * 0.06); c.fill();
      break;
    case 'note':
    case 'envelope':
      c.fillStyle = face;
      c.beginPath(); c.roundRect(x, y, s * 1.6, s * 1.6, s * 0.1); c.fill();
      c.fillStyle = light;
      c.fillRect(x, y + s * 0.26, s * 1.6, s * 0.1);
      break;
    case 'pin':
    case 'button':
      c.fillStyle = COLORS.alert;
      c.beginPath(); c.arc(x, y, s * 0.36, 0, TAU); c.fill();
      break;
    case 'curtain':
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? face : light;
        c.beginPath(); c.roundRect(x + i * s * 0.5, y, s * 0.38, s * 2, s * 0.18); c.fill();
      }
      break;
    default:
      c.fillStyle = face;
      c.beginPath(); c.roundRect(x, y, s * 1.5, s * 1.5, s * 0.24); c.fill();
  }
}

export function createBackdrop() {
  const state = {
    level: -1, chapter: 1, props: [], fibre: null, t: 0, reduce: false,
    shakeX: 0, shakeY: 0,
  };

  function build(levelId) {
    const chapter = (worldOfLevel(levelId, WORLDS) || { id: 1 }).id;
    const region = regionOf(chapter);
    const look = chapterLook(chapter);
    // A deterministic scattering, so a level always looks the same.
    let seed = (levelId * 7919 + 13) % 2147483647;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const names = (region && region.props) || ['offcut'];
    state.props = names.slice(0, 4).map((name, i) => ({
      name,
      u: 0.06 + rnd() * 0.88,
      v: 0.06 + rnd() * 0.86,
      s: 8 + rnd() * 10,
      drift: (rnd() - 0.5) * 0.6,
      phase: rnd() * TAU,
      i,
    }));
    state.fibre = { u: rnd(), delay: rnd() * 8, speed: 0.02 + rnd() * 0.02, spin: (rnd() - 0.5) * 0.4 };
    state.level = levelId;
    state.chapter = chapter;
    state.look = { face: shade(look.surface, 0.28), light: shade(look.surface, 0.5) };
  }

  return {
    // Behind the play plane: region props at low contrast, on the surface, never inside the sheet.
    drawBack({ ctx, ox, oy, t, W, H, players, ripples }) {
      void players; void ripples;
      if (state.level < 0) build(1);
      if (!state.look) return;
      ctx.save();
      ctx.globalAlpha = 0.34;
      for (const p of state.props) {
        const x = p.u * W;
        const y = p.v * H + (state.reduce ? 0 : Math.sin(state.t * p.drift + p.phase) * t * 0.1);
        // Keep the play sheet clear: props live in the surface margin only.
        if (x > ox - t * 2 && x < ox + 14 * t + t && y > oy - t * 2 && y < oy + 9 * t + t) continue;
        paintProp(ctx, p.name, x, y, Math.max(6, t * 0.28), state.look.face, state.look.light);
      }
      ctx.restore();
    },

    // In front of play: one paper fragment crossing the corner of the screen, under a tenth of
    // the frame, so it can never hide a character or a line the players drew.
    drawFront({ ctx, ox, oy, t, W, H }) {
      if (!state.fibre || !state.look) return;
      const f = state.fibre;
      const u = ((state.t * f.speed + f.delay) % 1.4) - 0.2;
      if (u < 0) return;
      const x = W * (1.05 - u);
      const y = H * 0.12 + Math.sin(state.t * 0.3 + f.delay) * t * 0.2;
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.translate(x, y);
      ctx.rotate(f.spin);
      ctx.fillStyle = COLORS.paper;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(t * 0.9, t * 0.16); ctx.lineTo(t * 0.72, t * 0.5); ctx.closePath();
      ctx.fill();
      ctx.restore();
      void ox; void oy;
    },

    // A landing rings the sheet once: a flat ring of card shade, no gradient.
    drawRipples({ ctx, ox, oy, t, ripples }) {
      if (!ripples || !ripples.length) return;
      ctx.save();
      for (const r of ripples) {
        const u = clamp(1 - r.life / r.max, 0, 1);
        ctx.globalAlpha = (1 - u) * 0.18;
        ctx.strokeStyle = COLORS.paperMuted;
        ctx.lineWidth = Math.max(1.5, t * 0.04);
        ctx.beginPath();
        ctx.ellipse(ox + r.x * t, oy + r.y * t, t * 0.4 + u * t * 1.6, t * 0.16 + u * t * 0.5, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    },

    // The simulation clock: the backdrop only needs to know how much time passed and which level
    // is being played. Reduced motion stills the drift.
    update(dt, info) {
      state.t += clamp(dt || 0, 0, 0.1);
      if (info && Number.isFinite(info.level) && info.level !== state.level) build(info.level);
      state.reduce = !!(info && info.reduceMotion);
    },
  };
}
