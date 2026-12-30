// fx.js — lightweight canvas particle system, confetti and screen shake.
// Particles are stored either in world space (grid units, drawn through the
// camera transform) or screen space (pixels, drawn as falling confetti).

export const FX = (() => {
  let shake = 0;
  const world = [];
  const screen = [];
  // Hard caps so bursts from frequent input cannot grow the particle arrays without limit.
  // When full, the oldest particles are dropped first.
  const MAX_WORLD = 360;
  const MAX_SCREEN = 160;
  function capArray(arr, max) { if (arr.length > max) arr.splice(0, arr.length - max); }
  const COLORS = ['#D84B34', '#E3A83B', '#2E7A76', '#74455F', '#F5E7C9', '#78996B', '#1D1619'];

  function drawStar(ctx, cx, cy, Ro, ri, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (-Math.PI / 2) + i * Math.PI / n;
      const r = (i % 2) ? ri : Ro;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function drawHeart(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.35);
    ctx.bezierCurveTo(cx - s, cy - s * 0.4, cx - s * 0.5, cy - s, cx, cy - s * 0.4);
    ctx.bezierCurveTo(cx + s * 0.5, cy - s, cx + s, cy - s * 0.4, cx, cy + s * 0.35);
    ctx.closePath();
  }

  function setShake(a) { if (a > shake) shake = a; }
  function shakeNow() { return shake; }
  function reset() { world.length = 0; screen.length = 0; shake = 0; }

  function worldBurst(x, y, o = {}) {
    const n = Math.min(o.count ?? 12, MAX_WORLD);
    const spd = o.speed ?? 4;
    const colors = o.colors || [o.color || '#FFD36A'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.4 + Math.random() * 0.9);
      const life = (o.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      world.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - (o.lift ?? 2),
        life, maxLife: o.life ?? 0.6,
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.8),
        color: colors[(Math.random() * colors.length) | 0],
        shape: o.shape ?? 'circle',
        grav: o.grav ?? 14,
        spin: (Math.random() * 2 - 1) * 6,
        rot: Math.random() * Math.PI,
      });
    }
    capArray(world, MAX_WORLD);
  }

  function confettiBurst(n = 150) {
    n = Math.min(n, MAX_SCREEN);
    const w = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
    for (let i = 0; i < n; i++) {
      screen.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 160,
        vx: (Math.random() * 2 - 1) * 60,
        vy: 80 + Math.random() * 170,
        life: 2.4 + Math.random() * 1.8,
        maxLife: 4.2,
        size: 6 + Math.random() * 9,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        rot: Math.random() * Math.PI,
        vr: (Math.random() * 2 - 1) * 9,
        sway: Math.random() * Math.PI * 2,
      });
    }
    capArray(screen, MAX_SCREEN);
  }

  function update(dt) {
    shake *= Math.exp(-dt * 9);
    if (shake < 0.05) shake = 0;
    for (let i = world.length - 1; i >= 0; i--) {
      const p = world[i];
      p.vy += (p.grav || 14) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += (p.spin || 0) * dt;
      p.life -= dt;
      if (p.life <= 0) world.splice(i, 1);
    }
    const H = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 800;
    for (let i = screen.length - 1; i >= 0; i--) {
      const p = screen[i];
      p.sway += dt * 3;
      p.x += (p.vx + Math.sin(p.sway) * 30) * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
      if (p.life <= 0 || p.y > H + 40) screen.splice(i, 1);
    }
  }

  function drawWorld(ctx, ox, oy, t) {
    for (const p of world) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      const x = ox + p.x * t, y = oy + p.y * t;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x, y);
      ctx.rotate(p.rot || 0);
      if (p.shape === 'star') {
        // A crisp four-point ink spark, not a childish star.
        drawStar(ctx, 0, 0, p.size * 1.5, p.size * 0.32, 4);
        ctx.fillStyle = p.color; ctx.fill();
      } else if (p.shape === 'crumb') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.7, -p.size * 0.45, p.size * 1.4, p.size * 0.9);
        ctx.strokeStyle = '#1D1619'; ctx.lineWidth = 0.8; ctx.strokeRect(-p.size * 0.7, -p.size * 0.45, p.size * 1.4, p.size * 0.9);
      } else if (p.shape === 'heart') {
        drawHeart(ctx, 0, 0, p.size);
        ctx.fillStyle = p.color; ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScreen(ctx, w, h) {
    for (const p of screen) {
      const a = Math.max(0, Math.min(1, p.life / 1.2));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Read-only particle counts, used by tests to check the caps.
  function counts() { return { world: world.length, screen: screen.length, maxWorld: MAX_WORLD, maxScreen: MAX_SCREEN }; }

  return { setShake, shakeNow, reset, worldBurst, confettiBurst, update, drawWorld, drawScreen, counts };
})();
