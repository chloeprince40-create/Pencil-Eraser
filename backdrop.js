// backdrop.js — the living manuscript behind and in front of the gameplay plane (§20–23, §44–45, §83).
//
// The old board had a paper texture and a few drifting doodles. This module is the page itself:
// three depths that move at different speeds, marginalia that twitches and writes itself, red
// corrections that crawl, a doodle that watches the pencil and hides from the eraser, and a
// foreground layer of loose paper that crosses in front of the play area without ever hiding it.
//
// Everything here is drawn in screen space inside the page rectangle, so the geometry of the level
// (`ox, oy, t`) stays the single source of truth for where the page is.

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// A tiny deterministic generator, so a level always has the same marginalia.
function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function createBackdrop() {
  const state = { level: -1, chapter: 1, far: [], mid: [], front: [], doodle: null, t: 0, lastOX: 0, drift: 0 };

  function build(levelId, chapter) {
    state.level = levelId;
    state.chapter = chapter;
    const r = rng(levelId * 7919 + chapter * 104729);
    // Far layer: the rest of the manuscript, out of focus. Slow, huge, barely there.
    state.far = [];
    for (let i = 0; i < 16; i++) {
      state.far.push({
        x: r(), y: r(),
        len: 0.1 + r() * 0.3,
        alpha: 0.05 + r() * 0.05,
        speed: 0.002 + r() * 0.002,
      });
    }
    // Mid layer: marginalia. Arrows, notes, numbers, red marks — the editor's handwriting.
    state.mid = [];
    const count = 8 + chapter * 3;
    for (let i = 0; i < count; i++) {
      const kind = r();
      state.mid.push({
        x: r(), y: r(),
        kind: kind < 0.34 ? 'note' : kind < 0.62 ? 'arrow' : kind < 0.82 ? 'number' : 'redline',
        size: 0.5 + r() * 0.8,
        phase: r() * TAU,
        delay: r() * 6,
        alpha: 0.11 + r() * 0.12 + chapter * 0.015,
      });
    }
    // Foreground: things that cross in front of the play area occasionally.
    state.front = [];
    for (let i = 0; i < 5; i++) {
      state.front.push({
        kind: i === 0 ? 'corner' : i === 1 ? 'shaving' : i === 2 ? 'sheet' : i === 3 ? 'redNote' : 'shadow',
        period: 11 + r() * 9,
        phase: r() * 20,
        y: 0.1 + r() * 0.8,
        speed: 0.04 + r() * 0.05,
      });
    }
    // §44: one doodle creature per chapter, drawn in the margin.
    state.doodle = {
      x: 0.82, y: 0.3,
      kind: chapter >= 3 ? 'worm' : 'bird',
      hide: 0, look: 0,
      blink: 2 + r() * 3,
      x0: 0.06 + r() * 0.06,
    };
  }

  function update(dt, o) {
    state.t += dt;
    if (state.level !== o.level || state.chapter !== o.chapter) build(o.level, o.chapter);
    const d = state.doodle;
    // The doodle watches the pencil and bolts into the margin when the eraser comes close.
    if (d) {
      const pencil = o.players && o.players.pencil;
      const eraser = o.players && o.players.eraser;
      const ex = eraser ? eraser.x : 99;
      if (ex < 3.2) d.hide = Math.min(1, d.hide + dt * 3.2);
      else d.hide = Math.max(0, d.hide - dt * 0.9);
      if (pencil) d.look = clamp((pencil.x - 8) * 0.12, -1, 1);
      d.blink -= dt;
      if (d.blink < -0.13) d.blink = 2 + Math.random() * 3;
      d.y = 0.28 + Math.sin(state.t * 0.6) * 0.02;
    }
    state.drift += dt;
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

  // ---- the two public draws -------------------------------------------------------------------
  // Far + mid layers, drawn under the tiles. `o` = { ctx, ox, oy, t, W, H, time, camera, attention }
  function drawBack(o) {
    const { ctx, ox, oy, t, W, H } = o;
    const pw = W * t, ph = H * t;
    const cam = o.camera || { x: 0, y: 0, zoom: 1 };
    const time = state.t;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, pw, ph); ctx.clip();
    ctx.lineCap = 'round';

    // Layer 1 — the rest of the manuscript, far away and very slow (§22, §97).
    const farShift = (cam.x * pw * 0.18) + Math.sin(time * 0.07) * t * 0.12;
    ctx.strokeStyle = '#2A2A30';
    for (const l of state.far) {
      ctx.globalAlpha = l.alpha;
      ctx.lineWidth = Math.max(1, t * 0.012);
      const x = ox + ((l.x - time * l.speed) % 1 + 1) % 1 * pw - farShift;
      const y = oy + l.y * ph;
      noteLine(ctx, x, y, l.len * pw, l.x * 20);
    }
    ctx.globalAlpha = 1;

    // Layer 2 — marginalia: notes crowding in, arrows twitching, red marks breathing (§21, §83).
    const midShift = cam.x * pw * 0.1;
    const att = o.attention || 0;
    for (const m of state.mid) {
      const wob = Math.sin(time * 0.9 + m.phase) * t * 0.035;
      const x = ox + m.x * pw - midShift + wob;
      const y = oy + m.y * ph;
      const appear = clamp((time - m.delay) / 1.6, 0, 1); // marks write themselves in
      if (appear <= 0) continue;
      const a = m.alpha * appear * (1 + att * 0.25);
      ctx.globalAlpha = clamp(a, 0, 0.6);
      ctx.lineWidth = Math.max(1, t * 0.014);
      ctx.strokeStyle = m.kind === 'redline' ? '#C4362F' : '#2A2A30';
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
      } else {
        // A red correction that crawls across the page and pauses (§43): diagonal, quick, varied.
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
      // The Struck Page onwards: long correction slashes that draw and fade on their own.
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
      // Rewrite: slips of paper drifting over the old text (§30).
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

    // §44: the doodle creature in the margin.
    const d = state.doodle;
    if (d && d.hide < 0.98) {
      const px = ox + pw * (d.x0 + d.x) ;
      const py = oy + ph * d.y;
      ctx.save();
      ctx.globalAlpha = 0.5 * (1 - d.hide);
      ctx.translate(px - d.hide * t * 1.6, py);
      ctx.strokeStyle = '#2A2A30';
      ctx.lineWidth = Math.max(1.2, t * 0.018);
      const s = t * 0.16;
      if (d.kind === 'bird') {
        // A bird drawn in two strokes.
        ctx.beginPath();
        ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.8, s, 0);
        ctx.moveTo(-s * 0.4, -s * 0.1); ctx.lineTo(-s * 0.2, s * 0.35);
        ctx.moveTo(s * 0.4, -s * 0.1); ctx.lineTo(s * 0.2, s * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * 0.9 + d.look * s * 0.2, -s * 0.2, Math.max(1, t * 0.012), 0, TAU);
        ctx.fillStyle = '#2A2A30'; ctx.fill();
      } else {
        // A worm: a scribbled line with a face at one end.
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
      // It blinks: for a moment the eye is a dash.
      if (d.blink < 0) {
        ctx.fillStyle = 'rgba(245,231,201,.9)';
        ctx.fillRect(s * 0.7, -s * 0.32, s * 0.5, s * 0.22);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // Foreground: loose paper crossing in front, fast (§45). Never opaque enough to hide play.
  function drawFront(o) {
    const { ctx, ox, oy, t, W, H } = o;
    const pw = W * t, ph = H * t;
    const cam = o.camera || { x: 0 };
    const time = state.t;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - t * 0.4, oy - t * 0.4, pw + t * 0.8, ph + t * 0.8); ctx.clip();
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
        // A sheet seen edge-on: mostly a bright line with one folded corner.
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
        // A crease in the sheet passing over the play area: a soft diagonal, never a haze.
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

  // Paper that bends under an impact (§23, §35): rings that spread and fade from a landing point.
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
