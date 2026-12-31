// fx.js — material particles (§52–53 of the animation brief).
//
// The old system sprayed coloured dots, stars and hearts. Nothing on a manuscript does that: paper
// sheds fibres, graphite powders, rubber crumbles, ink spits, a correction leaves red. Each burst
// now names a material, and the material decides the colour, the weight, the drag, the shape and how
// it dies. Particles are pooled by a hard cap so a burst cannot grow the arrays without limit.

export const MATERIALS = Object.freeze({
  graphite: { colors: ['#3A3540', '#4A4450', '#5A5462'], grav: 9, drag: 2.2, life: 0.55, size: 1.6, shape: 'grain', lift: 1.2 },
  charcoal: { colors: ['#26242A', '#3A3740', '#4A4650'], grav: 11, drag: 2.6, life: 0.7, size: 2.2, shape: 'grain', lift: 1.0 },
  eraserDust: { colors: ['#F3D3DC', '#E9B9C7', '#FFF6E6'], grav: 5, drag: 1.4, life: 0.85, size: 2.4, shape: 'crumb', lift: 1.6 },
  chalk: { colors: ['#F6F1E4', '#E7E1D2', '#FFFDF6'], grav: 3.5, drag: 1.8, life: 1.1, size: 2.0, shape: 'powder', lift: 1.9 },
  paper: { colors: ['#F7E2B4', '#E9CFA0', '#FFF8E6'], grav: 12, drag: 1.1, life: 0.85, size: 3.2, shape: 'fibre', lift: 1.4 },
  ink: { colors: ['#2A2432', '#3A2A3F', '#1D1824'], grav: 15, drag: 0.7, life: 0.9, size: 2.6, shape: 'drop', lift: 2.2 },
  red: { colors: ['#C4362F', '#8E1F1B', '#A5301F'], grav: 13, drag: 0.9, life: 0.75, size: 2.4, shape: 'sliver', lift: 1.6 },
  scrap: { colors: ['#FFF8E6', '#F6E6C4', '#E9D2A6'], grav: 10, drag: 1.6, life: 1.3, size: 4.2, shape: 'scrap', lift: 2.6 },
  shaving: { colors: ['#E3A83B', '#C89A6B', '#A96D20'], grav: 8, drag: 2.4, life: 1.5, size: 3.4, shape: 'shaving', lift: 2.0 },
  graphiteStroke: { colors: ['#34313A', '#4A4450', '#625B66'], grav: 5.5, drag: 3.4, life: 0.42, size: 1.35, shape: 'grain', lift: 0.8 },
  rubberCrumb: { colors: ['#E9A9B8', '#F3D3DC', '#C96E89'], grav: 7.5, drag: 1.1, life: 0.72, size: 2.8, shape: 'crumb', lift: 1.1 },
  woodShaving: { colors: ['#D6A06C', '#F0C99A', '#A96F45'], grav: 6.5, drag: 1.8, life: 1.25, size: 3.8, shape: 'shaving', lift: 1.8 },
  paperFibre: { colors: ['#F5E9D1', '#FFF8EA', '#D5C4A5'], grav: 4.8, drag: 2.7, life: 0.95, size: 2.2, shape: 'fibre', lift: 1.7 },
});

export const FX = (() => {
  let shake = 0;
  const world = [];
  const screen = [];
  const MAX_WORLD = 360;
  const MAX_SCREEN = 160;
  function capArray(arr, max) { if (arr.length > max) arr.splice(0, arr.length - max); }
  function setShake(a) { if (a > shake) shake = a; }
  function shakeNow() { return shake; }
  function reset() { world.length = 0; screen.length = 0; shake = 0; }
  function count() { return world.length; }

  // One burst of one material. `count` is always clamped by the cap.
  function worldBurst(x, y, o = {}) {
    const mat = MATERIALS[o.material] || null;
    const n = Math.min(o.count ?? 12, MAX_WORLD);
    const colors = o.colors || (mat ? mat.colors : ['#5A5462']);
    const baseGrav = o.grav ?? (mat ? mat.grav : 12);
    const baseLife = o.life ?? (mat ? mat.life : 0.6);
    const baseSize = o.size ?? (mat ? mat.size : 2.2);
    const shape = o.shape || (mat ? mat.shape : 'grain');
    const drag = o.drag ?? (mat ? mat.drag : 1.6);
    const spd = o.speed ?? 3.2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.35 + Math.random() * 0.95);
      const life = baseLife * (0.7 + Math.random() * 0.7);
      world.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - (o.lift ?? (mat ? mat.lift : 1.6)),
        life, maxLife: life,
        size: baseSize * (0.6 + Math.random() * 0.8),
        color: colors[(Math.random() * colors.length) | 0],
        shape,
        grav: baseGrav,
        drag,
        // Every grain has a little rotation and a slight curl, so nothing falls like a dot (§53).
        spin: (Math.random() * 2 - 1) * (shape === 'scrap' || shape === 'fibre' ? 5 : 9),
        rot: Math.random() * Math.PI,
        curl: (Math.random() * 2 - 1) * 0.6,
      });
    }
    capArray(world, MAX_WORLD);
  }

  // Celebration: manuscript materials, never toys. Torn paper, red correction slashes,
  // graphite grains and a few fibres — the page throwing a party in its own language.
  function confettiBurst(n = 150) {
    n = Math.min(n, MAX_SCREEN);
    const w = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
    const palettes = [MATERIALS.scrap.colors, MATERIALS.red.colors, MATERIALS.graphite.colors, MATERIALS.paper.colors];
    const shapes = ['scrap', 'sliver', 'grain', 'fibre'];
    for (let i = 0; i < n; i++) {
      const kind = i % 4;
      const colors = palettes[kind];
      screen.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 160,
        vx: (Math.random() * 2 - 1) * 50,
        vy: 70 + Math.random() * 150,
        life: 2.6 + Math.random() * 1.8,
        maxLife: 4.4,
        size: 5 + Math.random() * 8,
        color: colors[(Math.random() * colors.length) | 0],
        rot: Math.random() * Math.PI,
        vr: (Math.random() * 2 - 1) * 8,
        sway: Math.random() * Math.PI * 2,
        shape: shapes[kind],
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
      // Drag by material: dust hangs, ink drops, paper flutters.
      const k = Math.exp(-(p.drag || 1.5) * dt);
      p.vx *= k;
      p.x += p.vx * dt + Math.sin((p.rot || 0) + p.life * 6) * (p.curl || 0) * dt * 0.6;
      p.y += p.vy * dt;
      p.rot += (p.spin || 0) * dt;
      p.life -= dt;
      if (p.life <= 0) world.splice(i, 1);
    }
    const H = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 800;
    for (let i = screen.length - 1; i >= 0; i--) {
      const p = screen[i];
      p.sway += dt * 3;
      p.x += (p.vx + Math.sin(p.sway) * 26) * dt;
      p.y += p.vy * dt;
      p.vy += 36 * dt;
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
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      const s = p.size;
      switch (p.shape) {
        case 'fibre': // a paper fibre: a bent hair
          ctx.lineWidth = Math.max(0.8, s * 0.3);
          ctx.beginPath();
          ctx.moveTo(-s, 0);
          ctx.quadraticCurveTo(0, -s * 0.8, s, s * 0.2);
          ctx.stroke();
          break;
        case 'crumb': // a rubber crumb: a small angular chip
          ctx.beginPath();
          ctx.moveTo(-s * 0.8, -s * 0.4); ctx.lineTo(s * 0.5, -s * 0.6);
          ctx.lineTo(s * 0.8, s * 0.3); ctx.lineTo(-s * 0.3, s * 0.6);
          ctx.closePath(); ctx.fill();
          break;
        case 'powder': // chalk: a soft fleck
          ctx.globalAlpha = a * 0.75;
          ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill();
          break;
        case 'drop': // ink: a bead with a tail
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.8, s * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.6); ctx.lineTo(-s * 0.3, -s * 0.6); ctx.lineTo(s * 0.3, -s * 0.6);
          ctx.closePath(); ctx.fill();
          break;
        case 'sliver': // correction red: a short slash
          ctx.lineWidth = Math.max(1, s * 0.5);
          ctx.beginPath(); ctx.moveTo(-s, -s * 0.3); ctx.lineTo(s, s * 0.3); ctx.stroke();
          break;
        case 'scrap': // torn paper: a quadrilateral with a curl shadow
          ctx.fillRect(-s * 0.8, -s * 0.5, s * 1.6, s);
          ctx.fillStyle = 'rgba(42,42,48,.25)';
          ctx.fillRect(-s * 0.8, s * 0.2, s * 1.6, s * 0.3);
          break;
        case 'shaving': // a pencil shaving: a curl
          ctx.lineWidth = Math.max(1.2, s * 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.9, 0.3, 4.9);
          ctx.stroke();
          break;
        default: // grain: graphite
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.7, s * 0.55, 0.4, 0, Math.PI * 2);
          ctx.fill();
          break;
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScreen(ctx, w, h) {
    for (const p of screen) {
      const a = Math.max(0, Math.min(1, p.life / 1.2));
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      const s = p.size;
      if (p.shape === 'sliver') {
        ctx.lineWidth = Math.max(1.4, s * 0.28);
        ctx.beginPath(); ctx.moveTo(-s, -s * 0.2); ctx.lineTo(s, s * 0.25); ctx.stroke();
      } else if (p.shape === 'fibre') {
        ctx.lineWidth = Math.max(0.8, s * 0.18);
        ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.6, s, s * 0.15); ctx.stroke();
      } else if (p.shape === 'grain') {
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.35, s * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-s / 2, -s / 3);
        ctx.lineTo(s / 2, -s / 2);
        ctx.lineTo(s / 2.2, s / 3);
        ctx.lineTo(-s / 2.4, s / 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(42,42,48,.25)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Read-only particle counts, used by tests to check the caps.
  function counts() { return { world: world.length, screen: screen.length, maxWorld: MAX_WORLD, maxScreen: MAX_SCREEN }; }

  return { setShake, shakeNow, reset, worldBurst, confettiBurst, update, drawWorld, drawScreen, counts, count };
})();
