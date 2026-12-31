// Flow, transitions and the stage start (§6.1, §6.2). This module is the clock and the geometry of
// how a reel plays as one continuous cartoon; it draws nothing into the game state and never reads
// the simulation, so every number here is testable on its own.
//
//   stage start  2.5 s: title card 1.2 s, iris opens on the hero prop 0.5 s, camera pulls back 0.8 s
//   clear        high five, stars stamped 1.5 s on the live stage, then the exit transition
//   death        ghosts rise, iris in and out, playing again within 1.5 s
//   exit         IR, WALK, WIPE, SPLAT, FLIP, DROP (§6.2)
//   build-in     tiles drop in left to right, 25 ms apart, each squashing on landing

export const REEL_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

// §6.1: "Stage start (2.5 s, any press skips)".
export const STAGE_START = Object.freeze({
  title: 1.2,     // the title card
  iris: 0.5,      // iris opens on the hero prop
  pull: 0.8,      // camera pulls back to the players
  total: 2.5,
});

// §6.1: clear shows stars on the live stage, then the exit transition. No results panel mid-reel.
export const CLEAR = Object.freeze({ highFive: 0.35, stars: 1.5 });

// §6.1: "playing again within 1.5 s".
export const DEATH = Object.freeze({ ghost: 0.5, irisIn: 0.25, hold: 0.25, irisOut: 0.25, total: 1.5 });

// §6.2: the six exit transitions, in the order the spec lists them.
export const EXIT_CODES = Object.freeze(['IR', 'WALK', 'WIPE', 'SPLAT', 'FLIP', 'DROP']);

export const TRANSITIONS = Object.freeze({
  IR: { name: 'Iris', seconds: 0.8, description: 'black circle closes on the high five, opens on the next start' },
  WALK: { name: 'Walk-through', seconds: 1.2, description: 'they walk into the door, the camera slides right one screen' },
  WIPE: { name: 'Prop wipe', seconds: 0.9, description: "the stage's hero prop crosses the screen" },
  SPLAT: { name: 'Blot splash', seconds: 1.0, description: 'ink over the lens, dripping off' },
  FLIP: { name: 'Page turn', seconds: 0.9, description: 'the stage peels like paper' },
  DROP: { name: 'Trapdoor', seconds: 1.1, description: 'the floor opens, they fall through film frames' },
});

// §6.2: build-in timing for a new stage.
export const BUILD_IN = Object.freeze({ perColumn: 0.025, drop: 0.28, squash: 0.12 });

export function isExitCode(code) {
  return EXIT_CODES.includes(code);
}

// The stage's exit, defaulting to the iris. A level may name `exit: 'WALK'` and the flow honours it.
export function exitCodeOf(level) {
  const code = level && level.exit;
  return isExitCode(code) ? code : 'IR';
}

export function transitionFor(code) {
  return TRANSITIONS[isExitCode(code) ? code : 'IR'];
}

// ---------------------------------------------------------------- the stage start

// Which part of the 2.5 s start we are in, and how far through it.
export function startPhase(t) {
  const time = Math.max(0, t);
  if (time < STAGE_START.title) return { phase: 'title', p: time / STAGE_START.title, done: false };
  if (time < STAGE_START.title + STAGE_START.iris) {
    return { phase: 'iris', p: (time - STAGE_START.title) / STAGE_START.iris, done: false };
  }
  if (time < STAGE_START.total) {
    return { phase: 'pull', p: (time - STAGE_START.title - STAGE_START.iris) / STAGE_START.pull, done: false };
  }
  return { phase: 'play', p: 1, done: true };
}

// §6.1: the card reads "Reel III · Scene 2 · The Clock Falls".
export function sceneTitle(level, sceneIndex) {
  const reel = REEL_NUMERALS[(level && level.reel ? level.reel : 1) - 1] || REEL_NUMERALS[0];
  const scene = Number.isFinite(sceneIndex) ? sceneIndex + 1 : 1;
  return `Reel ${reel} \u00b7 Scene ${scene} \u00b7 ${level ? level.name : ''}`.trim();
}

// The camera during the start: iris open on the hero prop, then a pull back to the players.
export function startCamera(t) {
  const { phase, p } = startPhase(t);
  if (phase === 'title') return { zoom: 1.6, focus: 'prop', iris: 0 };
  if (phase === 'iris') return { zoom: 1.6, focus: 'prop', iris: p };
  if (phase === 'pull') return { zoom: 1.6 - 0.6 * easeInOut(p), focus: 'players', iris: 1 };
  return { zoom: 1, focus: 'players', iris: 1 };
}

// ---------------------------------------------------------------- clear and death

// `t` seconds since the clear started. Stars are stamped on the live stage, then the exit runs.
export function clearStep(t, transitionSeconds) {
  const stars = Math.min(CLEAR.stars, Math.max(0, t - CLEAR.highFive));
  const out = Math.max(0, t - CLEAR.highFive - CLEAR.stars);
  return {
    phase: out > 0 ? 'exit' : t < CLEAR.highFive ? 'highfive' : 'stars',
    stars: Math.floor((stars / CLEAR.stars) * 3),
    starProgress: stars / CLEAR.stars,
    exitP: Math.min(1, out / Math.max(0.01, transitionSeconds)),
  };
}

export function deathStep(t) {
  const time = Math.max(0, t);
  if (time < DEATH.ghost) return { phase: 'ghost', p: time / DEATH.ghost, iris: 0 };
  if (time < DEATH.ghost + DEATH.irisIn) return { phase: 'iris-in', p: (time - DEATH.ghost) / DEATH.irisIn, iris: (time - DEATH.ghost) / DEATH.irisIn };
  if (time < DEATH.total - DEATH.irisOut) return { phase: 'hold', p: 1, iris: 1 };
  return { phase: 'iris-out', p: (time - (DEATH.total - DEATH.irisOut)) / DEATH.irisOut, iris: 1 - (time - (DEATH.total - DEATH.irisOut)) / DEATH.irisOut };
}

// ---------------------------------------------------------------- build-in

// §6.2: tiles drop in left to right, 25 ms apart, each squashing as it lands. Returns, for column x,
// how far through its drop it is (0 = not yet, 1 = landed).
export function buildInProgress(time, x) {
  const start = x * BUILD_IN.perColumn;
  const local = time - start;
  if (local <= 0) return 0;
  if (local >= BUILD_IN.drop) return 1;
  const f = local / BUILD_IN.drop;
  // Falls with gravity, then squashes into place.
  return easeInQuad(f);
}

// The squash is 1 at the moment of landing and settles to 0 over `squash` seconds.
export function buildInSquash(time, x) {
  const landed = x * BUILD_IN.perColumn + BUILD_IN.drop;
  const local = time - landed;
  if (local < 0 || local > BUILD_IN.squash) return 0;
  /**/return Math.sin((1 - local / BUILD_IN.squash) * Math.PI) * 0.12;
}

export function buildInSeconds(width) {
  return Math.max(0, width - 1) * BUILD_IN.perColumn + BUILD_IN.drop + BUILD_IN.squash;
}

// ---------------------------------------------------------------- the reel as one cartoon

// Stages run back to back with no menu between them (§6.1). A results panel appears at the end of
// each reel, not after each stage.
export function playReelPlan(levels) {
  const byReel = new Map();
  for (const level of levels) {
    const reel = level.reel || 1;
    if (!byReel.has(reel)) byReel.set(reel, []);
    byReel.get(reel).push(level);
  }
  const reels = [...byReel.keys()].sort((a, b) => a - b).map((reel) => {
    const stages = byReel.get(reel).sort((a, b) => a.id - b.id);
    return { reel, numeral: REEL_NUMERALS[reel - 1] || '', stages, last: stages[stages.length - 1] };
  });
  const order = reels.flatMap((r) => r.stages);
  return {
    reels,
    order,
    // True when clearing this level ends a reel, and the reel's results should be shown.
    endsReel(level) {
      const r = reels.find((r2) => r2.reel === (level.reel || 1));
      return !!r && r.last.id === level.id;
    },
    next(level) {
      const i = order.findIndex((l) => l.id === level.id);
      return i >= 0 && i + 1 < order.length ? order[i + 1] : null;
    },
  };
}

// ---------------------------------------------------------------- drawing

function easeInQuad(p) { return p * p; }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
function clamp01(p) { return Math.max(0, Math.min(1, p)); }

// An iris: a black frame with a hole that closes or opens.
export function drawIris(ctx, p, w, h, colour = '#0B0908') {
  const open = clamp01(p);
  const maxR = Math.hypot(w, h) * 0.62;
  const r = maxR * open;
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  if (r > 0.5) {
    ctx.moveTo(w / 2 + r, h / 2);
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  }
  ctx.fill('evenodd');
  ctx.restore();
}

// IR: the iris closes on the high five.
export function drawExitIris(ctx, p, w, h) {
  drawIris(ctx, 1 - clamp01(p), w, h);
}

// WALK: the camera slides right one screen, and the next stage builds in as it arrives.
export function drawExitWalk(ctx, p, w, h) {
  const slide = clamp01(p);
  ctx.save();
  ctx.fillStyle = '#0B0908';
  ctx.fillRect(0, 0, w, h);
  // The page edge travelling right, with the next stage's paper behind it.
  ctx.fillStyle = '#F3E3BC';
  ctx.fillRect(w * slide, 0, w, h);
  ctx.restore();
  void slide;
}

// WIPE: the stage's hero prop crosses the screen, huge.
export function drawExitWipe(ctx, p, w, h, prop = 'lamp') {
  const x = -0.4 * w + clamp01(p) * 1.8 * w;
  ctx.save();
  ctx.translate(x, h * 0.5);
  ctx.rotate(-0.06);
  const s = (h * 1.5) / 100;
  ctx.scale(s, s);
  // A prop-shaped silhouette; the caller can pass its own palette. Drawn big enough to cover.
  ctx.fillStyle = '#1B1410';
  ctx.beginPath();
  if (prop === 'mug') {
    ctx.moveTo(-34, -30); ctx.lineTo(34, -30); ctx.lineTo(26, 46); ctx.lineTo(-26, 46); ctx.closePath();
    ctx.moveTo(34, -18); ctx.arc(40, -6, 16, -Math.PI / 2, Math.PI / 2);
  } else if (prop === 'stapler') {
    ctx.moveTo(-56, -12); ctx.lineTo(56, -26); ctx.lineTo(56, -6); ctx.lineTo(-56, 12); ctx.closePath();
    ctx.rect(-58, 8, 116, 22);
  } else {
    // A desk lamp: shade, stem and foot. The reel's own hero prop.
    ctx.moveTo(-46, -40); ctx.lineTo(46, -40); ctx.lineTo(30, -8); ctx.lineTo(-30, -8); ctx.closePath();
    ctx.rect(-5, -8, 10, 46);
    ctx.ellipse(0, 40, 34, 10, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

// SPLAT: ink thrown over the lens, dripping off.
export function drawExitSplat(ctx, p, w, h, colour = '#1B1410') {
  const t = clamp01(p);
  const grow = Math.min(1, t / 0.35);
  const drip = Math.max(0, t - 0.35) / 0.65;
  ctx.save();
  ctx.fillStyle = colour;
  const cx = w * 0.5, cy = h * 0.5;
  const r = Math.hypot(w, h) * 0.62 * easeInOut(grow);
  if (grow > 0.02) {
    ctx.beginPath();
    const points = 40;
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * Math.PI * 2;
      const wob = 1 + Math.sin(a * 5 + t * 6) * 0.06 + Math.sin(a * 9) * 0.03;
      const px = cx + Math.cos(a) * r * wob, py = cy + Math.sin(a) * r * wob;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.fill();
  }
  // Drips running off the bottom edge.
  for (let i = 0; i < 7; i++) {
    const x = w * (0.1 + i * 0.13);
    const len = h * 0.25 * Math.min(1, drip * (1 + (i % 3) * 0.35));
    ctx.fillRect(x, h - len, w * 0.012 + (i % 3) * w * 0.004, len);
  }
  ctx.restore();
}

// FLIP: the stage peels like paper to show the next.
export function drawExitFlip(ctx, p, w, h) {
  const t = clamp01(p);
  const fold = easeInOut(t);
  ctx.save();
  // The next page underneath, blank paper.
  ctx.fillStyle = '#F3E3BC';
  ctx.fillRect(w * fold * 0.5, 0, w, h);
  // The peeling page, a triangle whose edge runs diagonally.
  const ex = w * (1 - fold * 1.15);
  ctx.fillStyle = '#E7D3A8';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(ex, 0); ctx.lineTo(0, h * (1 - fold * 0.9)); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(27,20,16,0.35)';
  ctx.lineWidth = Math.max(2, w * 0.002);
  ctx.beginPath();
  ctx.moveTo(ex, 0); ctx.lineTo(0, h * (1 - fold * 0.9));
  ctx.stroke();
  ctx.restore();
}

// DROP: the floor opens, both fall through film frames and land squashed.
export function drawExitDrop(ctx, p, w, h) {
  const t = clamp01(p);
  const open = Math.min(1, t / 0.3);
  const fall = Math.max(0, (t - 0.3) / 0.7);
  ctx.save();
  // The floor splitting and folding down.
  const gap = w * 0.16 * open;
  ctx.fillStyle = '#0B0908';
  ctx.fillRect(w / 2 - gap, h * 0.72, gap * 2, h * 0.28);
  // Film frames rushing past on the way down.
  ctx.globalAlpha = 0.5 * (1 - fall);
  ctx.strokeStyle = '#F3E3BC';
  ctx.lineWidth = Math.max(2, h * 0.006);
  for (let i = 0; i < 5; i++) {
    const y = h * (0.72 + i * 0.09 - fall * 0.5);
    ctx.strokeRect(w * 0.2, y, w * 0.6, h * 0.08);
  }
  ctx.restore();
}

export function drawTransition(ctx, code, p, w, h, opts = {}) {
  switch (isExitCode(code) ? code : 'IR') {
    case 'IR': drawExitIris(ctx, p, w, h); break;
    case 'WALK': drawExitWalk(ctx, p, w, h); break;
    case 'WIPE': drawExitWipe(ctx, p, w, h, opts.prop); break;
    case 'SPLAT': drawExitSplat(ctx, p, w, h, opts.colour); break;
    case 'FLIP': drawExitFlip(ctx, p, w, h); break;
    case 'DROP': drawExitDrop(ctx, p, w, h); break;
    default: drawExitIris(ctx, p, w, h); break;
  }
}

// The title card itself: "Reel III · Scene 2 · The Clock Falls", on film, with a leader count.
export function drawTitleCard(ctx, title, p, w, h, opts = {}) {
  const t = clamp01(p);
  const inP = Math.min(1, t / 0.18);
  const outP = t > 0.82 ? (t - 0.82) / 0.18 : 0;
  const alpha = inP * (1 - outP);
  ctx.save();
  ctx.globalAlpha = alpha;
  // A film frame: black surround with the academy ratio window.
  ctx.fillStyle = '#0B0908';
  ctx.fillRect(0, h * 0.28, w, h * 0.44);
  ctx.strokeStyle = 'rgba(243,227,188,0.35)';
  ctx.lineWidth = Math.max(2, h * 0.004);
  ctx.strokeRect(w * 0.06, h * 0.31, w * 0.88, h * 0.38);
  // Sprockets, marching with the count.
  ctx.fillStyle = 'rgba(243,227,188,0.5)';
  for (let i = 0; i < 12; i++) {
    const x = w * 0.1 + i * (w * 0.072);
    ctx.fillRect(x, h * 0.3, w * 0.012, h * 0.018);
    ctx.fillRect(x, h * 0.672, w * 0.012, h * 0.018);
  }
  ctx.fillStyle = opts.colour || '#F3E3BC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(h * 0.075)}px ${opts.titleFont || 'Chango, serif'}`;
  ctx.fillText(title, w / 2, h * 0.48);
  ctx.restore();
}

// The leader countdown: 3, 2, 1 over the film count, for the title screen (not the stage start).
export function drawLeaderCount(ctx, t, w, h) {
  const n = 3 - Math.floor(Math.max(0, t) % 3);
  const phase = (Math.max(0, t) % 1);
  ctx.save();
  ctx.globalAlpha = 0.85 * (1 - phase);
  ctx.strokeStyle = '#F3E3BC';
  ctx.lineWidth = Math.max(2, h * 0.006);
  const r = h * (0.18 + phase * 0.12);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - r * 1.6, h / 2); ctx.lineTo(w / 2 + r * 1.6, h / 2);
  ctx.moveTo(w / 2, h / 2 - r * 1.6); ctx.lineTo(w / 2, h / 2 + r * 1.6);
  ctx.stroke();
  ctx.fillStyle = '#F3E3BC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(h * 0.34)}px Chango, serif`;
  ctx.fillText(String(n), w / 2, h / 2);
  ctx.restore();
}
