// backdrop.js — the living manuscript behind and in front of the gameplay plane.
//
// The page is not a sheet with doodles pasted on. It is an illustrated world that is still being
// drawn: far-off diagrams drift slowly, marginalia writes itself, a doodle watches the pencil and
// hides from the eraser, and loose fibres cross in front without hiding play. Density and colour
// follow the chapter (worlds.js CHAPTER_LOOK) so each draft of the manuscript feels different.
//
// Everything here is drawn in screen space inside the page rectangle, so the geometry of the level
// (`ox, oy, t`) stays the single source of truth for where the page is.

import { chapterLook } from './worlds.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// A tiny deterministic generator, so a level always has the same marginalia.
function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function createBackdrop() {
  const state = {
    level: -1, chapter: 1, far: [], mid: [], front: [], fibres: [],
    doodle: null, t: 0, lastOX: 0, drift: 0, moment: null, momentAt: 18,
    react: 0, look: { x: 0.5, y: 0.5 },
  };

  function build(levelId, chapter) {
    state.level = levelId;
    state.chapter = chapter;
    const look = chapterLook(chapter);
    const r = rng(levelId * 7919 + chapter * 104729);
    const dens = look.density;
    // Far layer: the rest of the manuscript, out of focus. Slow, huge, barely there.
    state.far = [];
    const farN = 8 + Math.round(dens * 14);
    for (let i = 0; i < farN; i++) {
      const kind = r();
      state.far.push({
        x: r(), y: r(),
        len: 0.08 + r() * 0.28,
        alpha: 0.04 + r() * 0.05,
        speed: 0.0015 + r() * 0.002,
        kind: kind < 0.45 ? 'line' : kind < 0.7 ? 'diagram' : kind < 0.88 ? 'ghost' : 'blot',
        size: 0.4 + r() * 0.8,
        phase: r() * TAU,
      });
    }
    // Mid layer: authored marginalia. Arrows, notes, numbers, red marks — the editor's handwriting.
    state.mid = [];
    const count = Math.round(5 + dens * 16);
    for (let i = 0; i < count; i++) {
      const kind = r();
      let k;
      if (chapter >= 4 && kind < 0.38) k = 'redline';
      else if (chapter >= 3 && kind < 0.28) k = 'ghost';
      else if (kind < 0.3) k = 'note';
      else if (kind < 0.52) k = 'arrow';
      else if (kind < 0.7) k = 'number';
      else if (kind < 0.84) k = 'circle';
      else k = 'underline';
      state.mid.push({
        x: r(), y: r(),
        kind: k,
        size: 0.5 + r() * 0.8,
        phase: r() * TAU,
        delay: r() * 7,
        alpha: 0.1 + r() * 0.12 + dens * 0.08,
      });
    }
    // Paper fibres: almost static, they shift with breath.
    state.fibres = [];
    for (let i = 0; i < 18; i++) {
      state.fibres.push({ x: r(), y: r(), len: 0.02 + r() * 0.05, ang: r() * TAU, ph: r() * TAU });
    }
    // Foreground: things that cross in front of the play area occasionally.
    state.front = [];
    for (let i = 0; i < 5; i++) {
      state.front.push({
        kind: i === 0 ? 'corner' : i === 1 ? 'shaving' : i === 2 ? 'sheet' : i === 3 ? 'redNote' : 'shadow',
        period: 11 + r() * 9,
        phase: r() * 20,
        y: 0.1 + r() * 0.8,
        speed: 0.035 + r() * 0.045,
      });
    }
    // One doodle creature per chapter, drawn in the margin. It is a mark, not a mascot.
    state.doodle = {
      x: 0.82, y: 0.3,
      kind: chapter >= 5 ? 'slip' : chapter >= 3 ? 'worm' : 'bird',
      hide: 0, look: 0,
      blink: 2 + r() * 3,
      x0: 0.06 + r() * 0.06,
    };
    state.moment = null;
    state.momentAt = 14 + r() * 10;
  }

  function update(dt, o) {
    state.t += dt;
    if (state.level !== o.level || state.chapter !== o.chapter) build(o.level, o.chapter);
    const look = chapterLook(state.chapter);
    const d = state.doodle;
    const pencil = o.players && o.players.pencil;
    const eraser = o.players && o.players.eraser;
    if (d) {
      const ex = eraser ? eraser.x : 99;
      if (ex < 3.2) d.hide = Math.min(1, d.hide + dt * 3.2);
      else d.hide = Math.max(0, d.hide - dt * 0.9);
      if (pencil) d.look = clamp((pencil.x - 8) * 0.12, -1, 1);
      d.blink -= dt;
      if (d.blink < -0.13) d.blink = 2.4 + (state.t % 2.1);
      d.y = 0.28 + Math.sin(state.t * 0.6 * look.motion) * 0.02;
    }
    // The page leans toward activity: drawings look at whoever is nearest.
    if (pencil && eraser) {
      const mx = (pencil.x + eraser.x) * 0.5;
      const my = (pencil.y + eraser.y) * 0.5;
      state.look.x += (clamp(mx / 16, 0, 1) - state.look.x) * (1 - Math.exp(-dt * 1.4));
      state.look.y += (clamp(my / 12, 0, 1) - state.look.y) * (1 - Math.exp(-dt * 1.4));
    }
    const busy = (pencil && Math.abs(pencil.vx || 0) > 0.4 ? 1 : 0) + (eraser && Math.abs(eraser.vx || 0) > 0.4 ? 1 : 0);
    state.react += (busy - state.react) * (1 - Math.exp(-dt * 1.8));
    // Scripted micro-moment: rare, authored, never random junk.
    if (!state.moment) {
      state.momentAt -= dt;
      if (state.momentAt <= 0) {
        const kinds = state.chapter >= 4 ? ['arrow', 'ghost', 'corner'] : ['doodleRun', 'ghost', 'corner'];
        state.moment = { kind: kinds[Math.floor(state.t * 3) % kinds.length], t: 0 };
        state.momentAt = 16 + (state.chapter * 1.4);
      }
    } else {
      state.moment.t += dt;
      if (state.moment.t > 2.4) state.moment = null;
    }
    state.drift += dt * look.motion;
  }

  // ---- drawing helpers ------------------------------------------------------------------------
  function noteLine(ctx, x, y, w, seed) {
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const yy = y + Math.sin(u * 9 + seed) * 1.5;
      if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x + w * u, yy);
    }
    ctx.stroke();
  }

  function drawArrow(ctx, x, y, s, flip) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.1, x + s, y + (flip ? s * 0.12 : -s * 0.12));
    ctx.moveTo(x + s, y + (flip ? s * 0.12 : -s * 0.12));
    ctx.lineTo(x + s * 0.72, y + (flip ? s * 0.02 : -s * 0.3));
    ctx.moveTo(x + s, y + (flip ? s * 0.12 : -s * 0.12));
    ctx.lineTo(x + s * 0.7, y + (flip ? s * 0.3 : -s * 0.02));
    ctx.stroke();
  }

  function drawDiagram(ctx, x, y, s, ph) {
    ctx.beginPath();
    ctx.rect(x, y, s * 1.2, s * 0.8);
    ctx.moveTo(x, y + s * 0.8);
    ctx.lineTo(x + s * 0.3, y + s * 0.25);
    ctx.lineTo(x + s * 0.7, y + s * 0.5);
    ctx.lineTo(x + s * 1.2, y + s * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + s * 0.7, y + s * 0.5, s * 0.06, 0, TAU);
    ctx.fill();
  }

  // ---- the two public draws -------------------------------------------------------------------
  function drawBack(o) {
    const { ctx, ox, oy, t, W, H } = o;
    const pw = W * t, ph = H * t;
    const cam = o.camera || { x: 0, y: 0, zoom: 1 };
    const time = state.t;
    const look = chapterLook(state.chapter);
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, pw, ph); ctx.clip();
    ctx.lineCap = 'round';

    // Layer 1 — the rest of the manuscript, far away and very slow.
    const farShift = (cam.x * pw * 0.18) + Math.sin(time * 0.07) * t * 0.12;
    ctx.strokeStyle = look.accent;
    ctx.fillStyle = look.accent;
    for (const l of state.far) {
      ctx.globalAlpha = l.alpha * (0.85 + 0.15 * Math.sin(time * 0.3 + l.phase));
      ctx.lineWidth = Math.max(1, t * 0.012);
      const x = ox + ((l.x - time * l.speed) % 1 + 1) % 1 * pw - farShift;
      const y = oy + l.y * ph + Math.sin(time * 0.2 + l.phase) * t * 0.02;
      if (l.kind === 'diagram') drawDiagram(ctx, x, y, t * 0.55 * l.size, l.phase);
      else if (l.kind === 'ghost') {
        ctx.globalAlpha *= 0.55 + 0.45 * Math.sin(time * 0.4 + l.phase);
        ctx.beginPath();
        ctx.ellipse(x, y, t * 0.35 * l.size, t * 0.18 * l.size, l.phase * 0.1, 0, TAU);
        ctx.stroke();
      } else if (l.kind === 'blot') {
        ctx.globalAlpha *= 0.35;
        ctx.beginPath();
        ctx.ellipse(x, y, t * 0.22 * l.size, t * 0.14 * l.size, 0.4, 0, TAU);
        ctx.fill();
      } else {
        noteLine(ctx, x, y, l.len * pw, l.x * 20);
      }
    }
    ctx.globalAlpha = 1;

    // Fibres in the paper: they shift a hair, never dance.
    ctx.strokeStyle = 'rgba(90,70,50,.18)';
    ctx.lineWidth = Math.max(0.6, t * 0.008);
    for (const f of state.fibres) {
      const wob = Math.sin(time * 0.5 + f.ph) * t * 0.01;
      const x = ox + f.x * pw + wob, y = oy + f.y * ph;
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(f.ang) * f.len * pw, y + Math.sin(f.ang) * f.len * pw * 0.4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Layer 2 — marginalia: notes crowding in, arrows twitching, red marks breathing.
    const midShift = cam.x * pw * 0.1;
    const att = o.attention || 0;
    for (const m of state.mid) {
      const wob = Math.sin(time * 0.9 * look.motion + m.phase) * t * 0.035;
      const lookPull = (state.look.x - 0.5) * t * 0.08;
      const x = ox + m.x * pw - midShift + wob + lookPull;
      const y = oy + m.y * ph;
      const appear = clamp((time - m.delay) / 1.6, 0, 1);
      if (appear <= 0) continue;
      const a = m.alpha * appear * (1 + att * 0.25);
      ctx.globalAlpha = clamp(a, 0, 0.62);
      ctx.lineWidth = Math.max(1, t * 0.014);
      ctx.strokeStyle = (m.kind === 'redline' || m.kind === 'circle') && state.chapter >= 3 ? '#C4362F' : '#2A2A30';
      if (m.kind === 'note') {
        const s = t * 0.22 * m.size;
        for (let k = 0; k < 3; k++) noteLine(ctx, x, y + k * s * 0.6, s * 1.7, m.phase + k);
      } else if (m.kind === 'arrow') {
        drawArrow(ctx, x, y, t * 0.5 * m.size, m.phase > 3);
      } else if (m.kind === 'number') {
        ctx.font = `${Math.round(t * 0.24 * m.size)}px "Courier Prime", monospace`;
        ctx.fillStyle = '#2A2A30';
        ctx.textAlign = 'center';
        ctx.fillText(String(1 + Math.floor(m.phase * 3)), x, y);
      } else if (m.kind === 'circle') {
        ctx.lineWidth = Math.max(1.4, t * 0.02);
        ctx.beginPath();
        ctx.ellipse(x, y, t * 0.28 * m.size, t * 0.14 * m.size, 0.15, 0, TAU * appear);
        ctx.stroke();
      } else if (m.kind === 'underline') {
        const len = t * (0.5 + m.size * 0.5) * appear;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.5, y + t * 0.04, x + len, y);
        ctx.stroke();
      } else if (m.kind === 'ghost') {
        ctx.globalAlpha *= 0.45 + 0.35 * Math.sin(time * 0.7 + m.phase);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + t * 0.3, y - t * 0.2, x + t * 0.55 * m.size, y);
        ctx.stroke();
      } else {
        const len = t * (0.7 + m.size * 0.8);
        const grow = 0.55 + 0.45 * Math.sin(time * 0.5 + m.phase);
        const rise = (m.phase > Math.PI ? -1 : 1) * t * (0.26 + m.size * 0.16);
        ctx.lineWidth = Math.max(1.4, t * 0.02);
        ctx.beginPath();
        ctx.moveTo(x, y + rise * 0.5);
        ctx.quadraticCurveTo(x + len * 0.5, y - rise * 0.2, x + len * grow, y + rise);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Chapter flavour drawn into the page itself.
    if (state.chapter >= 3) {
      for (let i = 0; i < (state.chapter >= 5 ? 4 : 3); i++) {
        const u = (time * 0.05 + i * 0.37) % 1;
        const y = oy + (0.16 + 0.66 * ((i * 0.43 + 0.12) % 1)) * ph;
        const x1 = ox + pw * (0.08 + 0.16 * (i % 2));
        const len = pw * (0.34 + 0.26 * ((i * 0.61) % 1)) * clamp((u - 0.15) / 0.5, 0, 1);
        if (len > 1) {
          ctx.globalAlpha = (0.1 + 0.1 * Math.sin(time * 0.6 + i * 2)) * (1 - Math.pow(u, 6));
          ctx.strokeStyle = '#C4362F';
          ctx.lineWidth = Math.max(2, t * 0.045);
          ctx.beginPath();
          ctx.moveTo(x1, y - t * 0.16);
          ctx.quadraticCurveTo(x1 + len * 0.55, y - t * 0.1, x1 + len, y + t * 0.18);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    if (state.chapter >= 5) {
      for (let i = 0; i < 3; i++) {
        const u = (time * 0.05 + i * 0.33) % 1;
        const x = ox + pw * (0.15 + 0.6 * u);
        const y = oy + ph * (0.2 + 0.5 * ((i * 0.41) % 1)) + Math.sin(time * 0.8 + i) * t * 0.1;
        ctx.globalAlpha = 0.13;
        ctx.fillStyle = '#FFF8E6';
        ctx.save();
        ctx.translate(x, y); ctx.rotate(Math.sin(time * 0.4 + i) * 0.12);
        ctx.fillRect(-t * 0.34, -t * 0.2, t * 0.68, t * 0.4);
        ctx.strokeStyle = 'rgba(42,42,48,.22)'; ctx.lineWidth = 1;
        ctx.strokeRect(-t * 0.34, -t * 0.2, t * 0.68, t * 0.4);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    if (state.chapter === 1) {
      // First pass: a faint construction grid and one unfinished sketch in the corner.
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = '#2A2A30';
      ctx.lineWidth = Math.max(0.8, t * 0.01);
      ctx.setLineDash([t * 0.08, t * 0.1]);
      ctx.strokeRect(ox + pw * 0.62, oy + ph * 0.12, pw * 0.28, ph * 0.22);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(ox + pw * 0.64, oy + ph * 0.3);
      ctx.quadraticCurveTo(ox + pw * 0.74, oy + ph * 0.16, ox + pw * 0.86, oy + ph * 0.28);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // The doodle creature in the margin.
    const d = state.doodle;
    if (d && d.hide < 0.98) {
      const px = ox + pw * (d.x0 + d.x);
      const py = oy + ph * d.y;
      ctx.save();
      ctx.globalAlpha = 0.5 * (1 - d.hide);
      ctx.translate(px - d.hide * t * 1.6, py);
      ctx.strokeStyle = '#2A2A30';
      ctx.lineWidth = Math.max(1.2, t * 0.018);
      const s = t * 0.16;
      if (d.kind === 'bird') {
        ctx.beginPath();
        ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.8, s, 0);
        ctx.moveTo(-s * 0.4, -s * 0.1); ctx.lineTo(-s * 0.2, s * 0.35);
        ctx.moveTo(s * 0.4, -s * 0.1); ctx.lineTo(s * 0.2, s * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * 0.9 + d.look * s * 0.2, -s * 0.2, Math.max(1, t * 0.012), 0, TAU);
        ctx.fillStyle = '#2A2A30'; ctx.fill();
      } else if (d.kind === 'slip') {
        ctx.fillStyle = 'rgba(255,248,230,.7)';
        ctx.beginPath();
        ctx.rect(-s, -s * 0.5, s * 2, s);
        ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const u = i / 8;
          const yy = Math.sin(u * 6 + state.t * 2) * s * 0.25;
          if (i === 0) ctx.moveTo(-s, yy); else ctx.lineTo(-s + 2 * s * u, yy);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s + d.look * s * 0.15, Math.sin(6 + state.t * 2) * s * 0.25, Math.max(1, t * 0.012), 0, TAU);
        ctx.fillStyle = '#2A2A30'; ctx.fill();
      }
      if (d.blink < 0) {
        ctx.fillStyle = 'rgba(245,231,201,.9)';
        ctx.fillRect(s * 0.7, -s * 0.32, s * 0.5, s * 0.22);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Rare authored moment: a doodle bolts, a ghost drawing appears, a corner flips.
    if (state.moment) {
      const u = clamp(state.moment.t / 2.4, 0, 1);
      ctx.save();
      if (state.moment.kind === 'doodleRun') {
        ctx.globalAlpha = (1 - u) * 0.45;
        ctx.strokeStyle = '#2A2A30';
        ctx.lineWidth = Math.max(1.2, t * 0.02);
        const x = ox + pw * (0.2 + u * 0.7);
        const y = oy + ph * 0.18 + Math.sin(u * 12) * t * 0.04;
        ctx.beginPath();
        ctx.moveTo(x - t * 0.12, y); ctx.quadraticCurveTo(x, y - t * 0.1, x + t * 0.12, y);
        ctx.stroke();
      } else if (state.moment.kind === 'ghost') {
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.28;
        ctx.strokeStyle = '#5A5A66';
        ctx.lineWidth = Math.max(1.4, t * 0.025);
        const x = ox + pw * 0.55, y = oy + ph * 0.42;
        ctx.beginPath();
        ctx.ellipse(x, y, t * 0.7, t * 0.35, -0.1, 0, TAU * Math.min(1, u * 1.4));
        ctx.stroke();
      } else if (state.moment.kind === 'arrow') {
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.55;
        ctx.strokeStyle = '#C4362F';
        ctx.lineWidth = Math.max(2, t * 0.04);
        drawArrow(ctx, ox + pw * 0.2, oy + ph * 0.7, t * (0.4 + u * 0.5), false);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Foreground: loose paper crossing in front, fast. Never opaque enough to hide play.
  function drawFront(o) {
    const { ctx, ox, oy, t, W, H } = o;
    const pw = W * t, ph = H * t;
    const cam = o.camera || { x: 0 };
    const time = state.t;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - t * 0.4, oy - t * 0.4, pw + t * 0.8, ph + t * 0.8); ctx.clip();
    // Page corners breathe: a slow flex, not a bounce.
    {
      const flex = Math.sin(time * 0.7) * 0.04;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#F2E2C4';
      ctx.beginPath();
      ctx.moveTo(ox + pw, oy);
      ctx.lineTo(ox + pw - t * (0.42 + flex), oy);
      ctx.lineTo(ox + pw, oy + t * (0.42 + flex));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(42,42,48,.28)'; ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const f of state.front) {
      const u = ((time * f.speed + f.phase) % 1);
      const x = ox - t * 0.6 + u * (pw + t * 1.2) - cam.x * pw * 0.3;
      const y = oy + f.y * ph + Math.sin(time * 0.7 + f.phase) * t * 0.08;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.5;
      if (f.kind === 'corner') {
        ctx.fillStyle = 'rgba(246,230,196,.85)';
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + t * 0.9, y - t * 0.25); ctx.lineTo(x + t * 0.7, y + t * 0.3);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(42,42,48,.25)'; ctx.lineWidth = 1; ctx.stroke();
      } else if (f.kind === 'shaving') {
        ctx.strokeStyle = 'rgba(200,154,107,.9)';
        ctx.lineWidth = Math.max(1.4, t * 0.03);
        ctx.beginPath();
        ctx.arc(x, y, t * 0.16, 0.4, 4.6);
        ctx.stroke();
      } else if (f.kind === 'sheet') {
        ctx.save();
        ctx.translate(x, y); ctx.rotate(Math.sin(time * 0.5 + f.phase) * 0.4);
        ctx.fillStyle = 'rgba(255,252,242,.55)';
        ctx.beginPath();
        ctx.moveTo(-t * 0.45, 0); ctx.lineTo(t * 0.3, -t * 0.1); ctx.lineTo(t * 0.45, t * 0.06); ctx.lineTo(-t * 0.4, t * 0.1);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(42,42,48,.22)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'redNote') {
        ctx.strokeStyle = 'rgba(196,54,47,.85)';
        ctx.lineWidth = Math.max(2, t * 0.05);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + t * 0.3, y - t * 0.12, x + t * 0.6, y);
        ctx.stroke();
      } else {
        const g = ctx.createLinearGradient(x, y, x + t * 1.6, y + t * 0.4);
        g.addColorStop(0, 'rgba(30,26,24,0)');
        g.addColorStop(0.45, 'rgba(30,26,24,.22)');
        g.addColorStop(0.55, 'rgba(255,252,242,.25)');
        g.addColorStop(1, 'rgba(30,26,24,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(1.5, t * 0.05);
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + t * 1.6, y + t * 0.4);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Paper that bends under an impact: rings that spread and fade from a landing point.
  function drawRipples(o) {
    const { ctx, ox, oy, t, ripples } = o;
    if (!ripples || !ripples.length) return;
    ctx.save();
    for (const r of ripples) {
      const u = clamp(r.t / 1.1, 0, 1);
      const rad = t * (0.25 + u * 1.5) * (r.power || 1);
      ctx.globalAlpha = (1 - u) * 0.18;
      ctx.strokeStyle = '#5A5A66';
      ctx.lineWidth = Math.max(1, t * 0.02 * (1 - u));
      ctx.beginPath();
      ctx.ellipse(ox + r.x * t, oy + r.y * t, rad, rad * 0.35, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  return { update, drawBack, drawFront, drawRipples, get state() { return state; } };
}
