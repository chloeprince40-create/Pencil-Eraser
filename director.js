// Stage engine (§7). Every stage may carry `actors: []`; each actor's position depends only on the
// level clock and its own paused time, so play stays deterministic and the golden digest stays a
// golden digest. A level with no actors goes through here untouched, exactly as it did before.
//
// Actor kinds: drop, fly, hand, spin, tiles, chase, zone, dark, boss.
// Coordinates are tiles; the floor surface is y=11 and a body spans y 10.11 to 11.
//
// The two co-op rules:
//   • Ink jams. An actor marked `jam` that touches a drawn line at a point with y < 10.7 freezes for
//     3 s. Ink within 0.6 of the contact is used up, with no refund. Floor bridges never jam.
//   • Rubbing kills wet things. An actor marked `wet` is destroyed when an eraser rub passes within
//     1.5 of it.
//   • A fly marked `step` stays frozen for 8 s instead of 3.
// Fairness: every attack warns for at least 1.5 s, hit boxes are 0.05 smaller than the art, and a
// stage with a jam or wet actor carries an inkwell at x=3 (48-wide: also x=26).

import { tileSolidAt, kill, collidesBox } from './physics.js';

export const FLOOR = 11;
export const WARN = 1.5;             // seconds every attack warns for
export const FALL_TIME = 0.35;       // a drop falls y=1 to the floor in this long
export const HOLD_TIME = 0.5;        // …stays this long
export const RISE_TIME = 1.0;        // …and rises in this long
export const JAM_FREEZE = 3;         // seconds an ink-jammed actor freezes
export const STEP_FREEZE = 8;        // seconds a `step` fly freezes for
export const JAM_COST = 0.6;         // ink used up around the contact point
export const WET_REACH = 1.5;        // an eraser rub within this destroys a wet actor
export const INKWELL_EVERY = 10;     // an inkwell pays out once every this many seconds
export const BODY_HALF = 0.29;       // character body half width, as in game.js
export const BODY_TOP = 0.89;        // body height above the feet
const SHRINK = 0.05;                 // hit boxes are 0.05 smaller than the art
const JAM_MAX_Y = 10.7;              // ink above this height can jam; at or below it is a bridge

// ---------------------------------------------------------------- geometry

export function bodyBox(p) {
  return {
    x0: p.x - BODY_HALF + SHRINK, x1: p.x + BODY_HALF - SHRINK,
    y0: p.y - BODY_TOP + SHRINK, y1: p.y - SHRINK,
  };
}

export function boxesOverlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function boxAround(cx, cy, hw, hh) {
  return { x0: cx - hw + SHRINK, x1: cx + hw - SHRINK, y0: cy - hh + SHRINK, y1: cy + hh - SHRINK };
}

function pointInBox(x, y, b) {
  return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// ---------------------------------------------------------------- ink contact

// The first drawn point at or above JAM_MAX_Y that sits inside `box`, or null.
export function inkContact(state, box) {
  for (const stroke of (state.inkStrokes || [])) {
    for (const q of stroke) {
      if (q.y < JAM_MAX_Y && pointInBox(q.x, q.y, box)) return q;
    }
  }
  return null;
}

// Ink within JAM_COST of (x, y) is used up, with no refund. Strokes left with one point go too.
export function consumeInk(state, x, y, r = JAM_COST) {
  let eaten = 0;
  for (let i = state.inkStrokes.length - 1; i >= 0; i--) {
    const stroke = state.inkStrokes[i];
    const keep = [];
    for (const q of stroke) {
      if (Math.hypot(q.x - x, q.y - y) <= r) eaten++;
      else keep.push(q);
    }
    if (keep.length !== stroke.length) {
      if (keep.length >= 2) state.inkStrokes[i] = keep;
      else state.inkStrokes.splice(i, 1);
    }
  }
  return eaten;
}

// ---------------------------------------------------------------- the director

export function createDirector(level) {
  const defs = Array.isArray(level.actors) ? level.actors : [];
  const actors = defs.map((def) => makeActor(def, level));
  const wells = [];
  // Every stage with a jam or wet actor has an inkwell at x=3, and at x=26 when it is 48 wide.
  // A stage can opt out with `noWells: true` (level 3 Mug Stomp): its black ink bottle matches
  // nothing a new player recognises, and the stage is winnable on its own ink budget.
  if (!level.noWells && actors.some((a) => a.jam || a.wet)) {
    wells.push({ x: 3, cd: 0 });
    if ((level.width || 24) >= 48) wells.push({ x: 26, cd: 0 });
  }
  return {
    level, actors, wells, time: 0,
    doorsLocked: actors.some((a) => a.kind === 'boss'),
    dark: actors.some((a) => a.kind === 'dark'),
    lights: [],
    prev: null,
    ghost: false,
    events: [],
  };
}

// The cells a stage shipped with, so a wall that goes away can put them back rather than leave a hole.
function captureCells(level, cells) {
  const base = new Map();
  for (const [x, y] of cells || []) {
    const row = level && level.tiles && level.tiles[y];
    base.set(x + ',' + y, row ? row[x] : '.');
  }
  return base;
}

function makeActor(def, level) {
  const a = {
    def, kind: def.kind, t: 0, frozen: 0, phase: 'idle', box: null, dead: false,
    jam: !!def.jam, wet: !!def.wet, step: !!def.step, view: null,
  };
  if (a.kind === 'chase') a.x = def.x0;
  if (a.kind === 'drop') a.x = def.x;
  if (a.kind === 'fly') { a.pos = { x: def.from[0], y: def.from[1] }; a.progress = 0; }
  if (a.kind === 'hand') a.angle = def.min ?? -30;
  if (a.kind === 'spin') a.angle = 0;
  if (a.kind === 'tiles') {
    a.live = !!def.startOn; a.flash = 0; a.applied = false;
    a.base = captureCells(level, def.cells);
  }
  if (a.kind === 'blot') { a.drawn = false; a.spent = false; a.erased = 0; a.base = captureCells(level, def.cells); }
  if (a.kind === 'zone') a.rubbed = false;
  if (a.kind === 'dark') a.radius = def.radius ?? 4;
  if (a.kind === 'boss') {
    a.hits = 0; a.dazed = 0; a.cycle = -1; a.targetX = null;
    const p1 = def.phase1 || {};
    if (p1.from) { a.x = p1.from[0]; a.y = p1.from[1]; }
    else {
      // A boss that stands and swings (§9 Old Tock) has no charge line: its body is at `phase1.x`,
      // or on its weak spot.
      a.x = p1.x ?? (def.weak && def.weak.x) ?? 12;
      a.y = FLOOR;
      a.bodyX = a.x;
    }
  }
  return a;
}

// One frame of actors. Called by game.step before the characters move, so belt and glue can compare
// against the pre-move positions.
export function stepActors(state, dt) {
  const dir = state.dir;
  if (!dir) return state;
  if (!dir.actors.length && !dir.wells.length) return state;
  dir.time += dt;
  dir.events.length = 0;
  dir.prev = { pencil: state.players.pencil.x, eraser: state.players.eraser.x };
  for (const a of dir.actors) {
    if (a.dead) continue;
    if (a.frozen > 0) a.frozen = Math.max(0, a.frozen - dt);
    else a.t += dt;
    // `at` keeps an actor off the stage until its cue: the minute hand joins at 25 s, the numerals
    // fall at 45. Before the cue it holds no box and no view, so it cannot touch anybody.
    if (a.def.at != null && a.t < a.def.at) { a.box = null; a.view = null; continue; }
    updateActor(state, dir, a, dt);
  }
  stepWells(state, dir, dt);
  return state;
}

function updateActor(state, dir, a, dt) {
  switch (a.kind) {
    case 'drop': return updateDrop(state, dir, a);
    case 'fly': return updateFly(state, dir, a);
    case 'hand': return updateHand(state, dir, a);
    case 'spin': return updateSpin(state, dir, a);
    case 'tiles': return updateTiles(state, dir, a);
    case 'blot': return updateBlot(state, dir, a);
    case 'chase': return updateChase(state, dir, a);
    case 'zone': return updateZone(state, dir, a);
    case 'dark': return updateDark(state, dir, a);
    case 'boss': return updateBoss(state, dir, a, dt);
    default: return undefined;
  }
}

// ---------------------------------------------------------------- drop

function updateDrop(state, dir, a) {
  const every = a.def.every || 5;
  const w = a.def.w ?? 2;
  const x = a.def.x;
  const u = mod(a.t + (a.def.offset || 0), every);
  const fallEnd = WARN + FALL_TIME, holdEnd = fallEnd + HOLD_TIME, riseEnd = holdEnd + RISE_TIME;
  let bottom = null;
  if (u < WARN) {
    a.phase = 'warn'; a.box = null;
    a.view = { kind: 'drop', x, w, phase: 'warn', shadow: u / WARN };
    return;
  }
  if (u < fallEnd) { a.phase = 'fall'; bottom = 1 + (FLOOR - 1) * ((u - WARN) / FALL_TIME); }
  else if (u < holdEnd) {
    a.phase = 'hold'; bottom = FLOOR;
    // The landing is the beat the whole drawer jumps on (§8 reel V).
    const cycle = Math.floor((a.t + (a.def.offset || 0)) / every);
    if (a.stompAt !== cycle) { a.stompAt = cycle; dir.events.push(a.def.art === 'button' ? 'stomp' : 'thud'); }
  }
  else if (u < riseEnd) { a.phase = 'rise'; bottom = FLOOR - (FLOOR - 1) * ((u - holdEnd) / RISE_TIME); }
  else { a.phase = 'idle'; a.box = null; a.view = { kind: 'drop', x, w, phase: 'idle', shadow: 0 }; return; }
  a.view = { kind: 'drop', x, w, phase: a.phase, shadow: 1, bottom };
  a.box = boxAround(x, bottom - 0.5, w / 2, 0.5);
  // A frozen actor is stuck, not swinging: it cannot hit anything until it comes free (§7).
  if (a.frozen > 0) return;
  // Ink jams the drop mid-fall, which is how Tilly's umbrella saves Mo. A drop that jams this
  // frame is frozen before anything can be hit: re-jamming above a player used to kill them on
  // the same frame the ink caught it.
  if (a.jam && a.phase !== 'rise') {
    const q = inkContact(state, a.box);
    if (q) { consumeInk(state, q.x, q.y); a.frozen = JAM_FREEZE; dir.events.push('jam'); return; }
  }
  hitPlayers(state, dir, a.box, 'drop');
}

// ---------------------------------------------------------------- fly

function updateFly(state, dir, a) {
  const from = a.def.from, to = a.def.to;
  const speed = a.def.speed || 5;
  const r = a.def.r ?? 0.25;
  const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const dur = Math.max(0.05, dist / speed);
  const every = a.def.every || WARN + dur + 1;
  // `every` is the spawn interval, so several flies can be in the air at once when the trip takes
  // longer than the interval.
  const live = Math.min(8, Math.ceil((WARN + dur) / every) + 1);
  const views = [];
  let jammed = null;
  for (let k = 0; k < live; k++) {
    const local = a.t + (a.def.offset || 0) - k * every;
    if (local < 0) break;
    if (local >= WARN + dur) continue;
    if (local < WARN) {
      views.push({ kind: 'fly', phase: 'warn', x: from[0], y: from[1], to, r, p: local / WARN });
      continue;
    }
    const f = Math.min(1, (local - WARN) / dur);
    // A fly stops at solid tiles rather than passing through the paper wall.
    let cut = f;
    const steps = Math.max(1, Math.ceil((f * dist) / 0.05));
    for (let i = 1; i <= steps; i++) {
      const g = (f * i) / steps;
      if (tileSolidAt(state, from[0] + (to[0] - from[0]) * g, from[1] + (to[1] - from[1]) * g)) {
        cut = (f * (i - 1)) / steps;
        break;
      }
    }
    const px = from[0] + (to[0] - from[0]) * cut;
    const py = from[1] + (to[1] - from[1]) * cut;
    const box = boxAround(px, py, r, r);
    views.push({ kind: 'fly', phase: cut < f ? 'stopped' : 'fly', x: px, y: py, to, r, p: cut });
    if (a.jam && a.frozen <= 0) {
      const q = inkContact(state, box);
      if (q) { consumeInk(state, q.x, q.y); jammed = q; }
    }
    if (state.dead || state.won) break;
    if (a.frozen <= 0) hitPlayers(state, dir, box, 'fly');
  }
  if (jammed) {
    a.frozen = a.step ? STEP_FREEZE : JAM_FREEZE;
    dir.events.push('jam');
  }
  a.views = views;
  a.view = views.length ? views[views.length - 1] : { kind: 'fly', phase: 'idle', x: from[0], y: from[1], to, r };
  a.box = views.length && views[views.length - 1].phase !== 'warn'
    ? boxAround(views[views.length - 1].x, views[views.length - 1].y, r, r) : null;
}

// ---------------------------------------------------------------- hand, spin

function armSeg(a, pivot, len, deg) {
  const rad = (deg * Math.PI) / 180;
  return { ax: pivot[0], ay: pivot[1], bx: pivot[0] + Math.sin(rad) * len, by: pivot[1] + Math.cos(rad) * len };
}

function updateHand(state, dir, a) {
  const d = a.def;
  const pivot = d.pivot, len = d.len;
  const min = d.min ?? -30, max = d.max ?? 30;
  let deg;
  if (d.period) deg = min + (max - min) * (0.5 - 0.5 * Math.cos((2 * Math.PI * a.t) / d.period));
  else {
    // A ticking hand: one step every `every` seconds, then back to the start.
    const stepDeg = d.step || 5;
    const n = Math.max(1, Math.round((max - min) / stepDeg));
    deg = min + (Math.floor(a.t / (d.every || 2)) % (n + 1)) * stepDeg;
  }
  a.angle = deg;
  const s = armSeg(a, pivot, len, deg);
  a.view = { kind: 'hand', phase: 'arm', seg: s, thick: 0.3 };
  // A jammed arm stops dead, which is how a player crosses a swinging one.
  if (a.jam && a.frozen <= 0) {
    const box = { x0: Math.min(s.ax, s.bx) - 0.15, x1: Math.max(s.ax, s.bx) + 0.15, y0: Math.min(s.ay, s.by) - 0.15, y1: Math.max(s.ay, s.by) + 0.15 };
    const q = inkContact(state, box);
    if (q) { consumeInk(state, q.x, q.y); a.frozen = JAM_FREEZE; dir.events.push('jam'); }
  }
  if (a.frozen > 0) return;
  // A 0.3-thick arm kills what it sweeps through.
  const box = { x0: Math.min(s.ax, s.bx), x1: Math.max(s.ax, s.bx), y0: Math.min(s.ay, s.by), y1: Math.max(s.ay, s.by) };
  a.box = { x0: box.x0 - 0.15 + SHRINK, x1: box.x1 + 0.15 - SHRINK, y0: box.y0 - 0.15 + SHRINK, y1: box.y1 + 0.15 - SHRINK };
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (segDist(p.x, p.y - BODY_TOP / 2, s.ax, s.ay, s.bx, s.by) < 0.15 + BODY_HALF - SHRINK) {
      kill(state); dir.events.push('hit'); return;
    }
  }
}

function updateSpin(state, dir, a) {
  const d = a.def;
  const deg = (a.t * (d.degPerSec || 45)) % 360;
  a.angle = deg;
  const s = armSeg(a, d.pivot, d.len, deg);
  a.box = { x0: Math.min(s.ax, s.bx) - 0.15, x1: Math.max(s.ax, s.bx) + 0.15, y0: Math.min(s.ay, s.by) - 0.15, y1: Math.max(s.ay, s.by) + 0.15 };
  a.view = { kind: 'spin', phase: 'arm', seg: s, thick: 0.3, kill: !!d.kill };
  if (!d.kill) return;   // by default a spin arm is solid like ink and standable, never lethal
  // A kill arm: the minute hand of a clock that has learned to swing. Ink jams it (§8.2 step 5).
  if (d.jam && a.frozen <= 0) {
    const q = inkContact(state, a.box);
    if (q) { consumeInk(state, q.x, q.y); a.frozen = JAM_FREEZE; dir.events.push('jam'); }
  }
  if (a.frozen > 0) return;
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (segDist(p.x, p.y - BODY_TOP / 2, s.ax, s.ay, s.bx, s.by) < 0.15 + BODY_HALF - SHRINK) {
      kill(state); dir.events.push('hit'); return;
    }
  }
}

// ---------------------------------------------------------------- tiles

function updateTiles(state, dir, a) {
  const d = a.def;
  const on = d.on ?? 2, off = d.off ?? 2;
  let live, until;
  if (d.afterX != null) {
    live = a.t >= d.afterX;
    until = d.afterX - a.t;
  } else {
    const cyc = on + off;
    const u = mod(a.t, cyc);
    live = u >= off;
    until = live ? cyc - u : off - u;
  }
  a.flash = until > 0 && until <= WARN ? 1 - until / WARN : 0;
  if (live !== a.live || !a.applied) {
    a.applied = true;
    setCells(state, a.def.cells, a.def.code, a.base, live);
    a.live = live;
  }
  a.view = { kind: 'tiles', phase: live ? 'on' : 'off', cells: d.cells, flash: a.flash };
}

// Adds or removes the actor's cells. A tile never appears inside a body: those cells stay blank for
// this change and are joined on the next one.
function setCells(state, cells, code, base, live) {
  for (const [x, y] of cells) {
    if (y < 0 || y >= state.height || x < 0 || x >= state.width) continue;
    if (live && bodyAt(state, x, y)) continue;
    state.grid[y][x] = live ? (code || 'p') : (base && base.has(x + ',' + y) ? base.get(x + ',' + y) : '.');
  }
}

function bodyAt(state, x, y) {
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (x + 1 > p.x - BODY_HALF && x < p.x + BODY_HALF && y + 1 > p.y - BODY_TOP && y < p.y) return true;
  }
  return false;
}

// ---------------------------------------------------------------- blot
//
// §8 reel IV: the Blot leans in and draws new walls. A wall appears the moment the Pencil crosses
// its `afterX`, and only a rub from the Eraser takes it away again — which is the stage's whole idea:
// the pencil's own progress is what arms the villain.
function updateBlot(state, dir, a) {
  const d = a.def;
  if (a.spent) { a.view = { kind: 'blot', phase: 'rubbed', cells: d.cells, x: d.cells[0][0] }; return; }
  if (!a.drawn) {
    const p = state.players.pencil;
    if (d.afterX != null && p && !p.dead && p.x >= d.afterX) {
      a.drawn = true;
      setCells(state, d.cells, d.code || 'i', a.base, true);
      dir.events.push('draw');
    }
  }
  a.erased = Math.max(0, a.erased - 0.02);
  a.view = { kind: 'blot', phase: a.drawn ? 'drawn' : 'waiting', cells: d.cells, x: d.cells[0][0], y: d.cells[0][1], lean: a.lean || 0 };
}

// ---------------------------------------------------------------- chase

function updateChase(state, dir, a) {
  const d = a.def;
  const speed = d.speed || 0.45, delay = d.delay || 0;
  a.x = d.x0 + speed * Math.max(0, a.t - delay);
  a.phase = a.t >= delay ? 'run' : 'wait';
  a.view = { kind: 'chase', phase: a.phase, x: a.x, art: d.art || 'wall' };
  // A wall moving right kills anyone left of it.
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (p.x + BODY_HALF - SHRINK < a.x) { kill(state); dir.events.push('hit'); return; }
  }
  a.box = { x0: a.x - 100, x1: a.x, y0: 0, y1: FLOOR };
}

// ---------------------------------------------------------------- zone, dark

function updateZone(state, dir, a) {
  const kind = a.def.zoneKind || a.def.zone || 'belt';
  let v = a.def.v || 0;
  let warn = 0;
  // §8 reel V: the drawer's battery belt throws its lever every few seconds, and the bounce pad is
  // the only thing that makes the *sign* of a belt matter.
  if (a.def.flip) {
    const period = a.def.flip.period ?? 6;
    const amp = a.def.flip.v ?? 1;
    const u = mod(a.t, period * 2);
    v = (u < period ? amp : -amp);
    const left = u < period ? period - u : period * 2 - u;
    warn = left < WARN ? 1 - left / WARN : 0;   // the battery yawns before it throws the lever
  }
  a.v = v;
  a.view = {
    kind: 'zone', phase: a.rubbed ? 'rubbed' : 'live',
    x0: a.def.x0, x1: a.def.x1, zone: kind, v, warn,
  };
}

function updateDark(state, dir, a) {
  dir.lights = ['pencil', 'eraser']
    .map((k) => state.players[k])
    .filter((p) => p && !p.dead)
    .map((p) => ({ x: p.x, y: p.y - BODY_TOP / 2, r: a.radius }));
  a.view = { kind: 'dark', phase: 'dark', radius: a.radius };
}

// ---------------------------------------------------------------- boss

// §9: three hit points, doors stay locked until it falls. The loop is jam → 3 s daze → rub the wet
// weak spot, three times.
function updateBoss(state, dir, a, dt) {
  const d = a.def;
  const total = d.hits || 3;
  if (a.hits >= total) {
    // The circles he drew come down with him: a wall that outlives its boss could seal the exit.
    if (!a.ringCleared) {
      a.ringCleared = true;
      for (const ph of [d.phase1, d.phase2, d.phase3]) {
        if (!ph || !ph.rings) continue;
        if (!a.ringBase) a.ringBase = captureCells(dir.level, ph.rings.cells);
        setCells(state, ph.rings.cells, 'i', a.ringBase, false);
        a.ringLive = false;
      }
    }
    a.dead = true; dir.doorsLocked = false; a.box = null;
    a.view = { kind: 'boss', phase: 'falls', x: a.x, y: a.y, hits: a.hits, total };
    return;
  }
  dir.doorsLocked = true;
  if (a.dazed > 0) {
    // Stuck in the ink where she hit it; the rivet on her pivot is the weak spot.
    a.dazed = Math.max(0, a.dazed - dt);
    a.phase = 'dazed';
    a.box = boxAround(a.x, a.y - 0.5, 0.9, 0.5);
    a.view = { kind: 'boss', phase: 'dazed', x: a.x, y: a.y, hits: a.hits, total, weak: { x: a.x, y: d.weak.y } };
    return;
  }
  const phaseDef = a.hits === 0 ? d.phase1 : a.hits === 1 ? d.phase2 : d.phase3;
  if (a.phaseEntered !== phaseDef) {
    a.phaseEntered = phaseDef;
    // "Phase 2 adds a belt", "phase 3 throws pins": the phase brings its own actors with it, once
    // each — a boss that dazes and comes back must not stack a second belt on the first.
    a.madePhases = a.madePhases || new Set();
    const extraKey = a.hits + ':' + phaseDef.kind;
    if (!a.madePhases.has(extraKey)) {
      a.madePhases.add(extraKey);
      for (const extra of phaseDef.plus || []) {
        const made = makeActor(Object.assign({ kind: extra.kind }, extra), dir.level);
        made.fromBoss = true;
        dir.actors.push(made);
      }
    }
  }
  const box = bossPhase(state, dir, a, phaseDef, dt);
  if (!box) { a.box = null; return; }
  a.box = box;
  // Ink jams the rivet, and the daze is the window to rub it.
  if (a.jam && a.frozen <= 0) {
    const q = inkContact(state, box);
    if (q) {
      consumeInk(state, q.x, q.y);
      a.frozen = JAM_FREEZE;
      a.dazed = JAM_FREEZE;
      dir.events.push('jam');
      return;
    }
  }
  if (a.frozen <= 0) hitPlayers(state, dir, box, 'boss');
}

function bossPhase(state, dir, a, p, dt) {
  if (p.kind === 'pendulum') {
    // The clock stands and swings: the pendulum is the attack, the case is the body, and ink on the
    // pendulum is what dazes it. In its last phase it walks left while the pendulum speeds up.
    if (p.walk) {
      if (a.bodyX == null) a.bodyX = a.x;
      a.bodyX = Math.max(p.minX ?? 3.5, a.bodyX - p.walk * (dt || 0));
      a.x = a.bodyX;
    } else if (a.bodyX != null) a.x = a.bodyX;
    const period = p.period || 3;
    const min = p.min ?? -60, max = p.max ?? 60;
    const deg = min + (max - min) * (0.5 - 0.5 * Math.cos((2 * Math.PI * a.t) / period));
    a.angle = deg;
    const s = armSeg(a, [a.x, p.pivotY ?? 2], p.len || 8.5, deg);
    a.view = { kind: 'boss', phase: 'pendulum', x: a.x, y: FLOOR, hits: a.hits, angle: deg, seg: s, art: (a.def && a.def.art) || 'clock' };
    const armBox = {
      x0: Math.min(s.ax, s.bx) - 0.15, x1: Math.max(s.ax, s.bx) + 0.15,
      y0: Math.min(s.ay, s.by) - 0.15, y1: Math.max(s.ay, s.by) + 0.15,
    };
    if (a.jam && a.frozen <= 0) {
      const q = inkContact(state, armBox);
      if (q) {
        consumeInk(state, q.x, q.y);
        a.frozen = JAM_FREEZE;
        a.dazed = JAM_FREEZE;
        dir.events.push('jam');
        return null;
      }
    }
    if (a.frozen > 0) return null;
    for (const key of ['pencil', 'eraser']) {
      const pl = state.players[key];
      if (!pl || pl.dead) continue;
      if (segDist(pl.x, pl.y - BODY_TOP / 2, s.ax, s.ay, s.bx, s.by) < 0.15 + BODY_HALF - SHRINK) {
        kill(state); dir.events.push('hit'); return null;
      }
    }
    return boxAround(a.x, FLOOR - 1, 1.2, 1);
  }
  if (p.kind === 'fly') {
    const every = p.every || 4;
    const speed = p.speed || 4;
    const from = p.from, to = p.to;
    const dirX = Math.sign(to[0] - from[0]) || 1;
    // One charge per `every` seconds: the sweep is speed * (every - warning) tiles long.
    const dur = Math.max(0.05, every - WARN);
    const u = mod(a.t + (p.offset || 0), every);
    // Phase 2 sends the twin from the opposite side, two seconds behind.
    const twinU = mod(a.t + (p.offset || 0) - (p.twin ? 2 : 0), every);
    const boxes = [];
    const one = (uu, isTwin) => {
      if (uu < WARN) {
        const sx = isTwin ? to[0] : from[0];
        const sy = isTwin ? to[1] : from[1];
        return { view: { kind: 'boss', phase: 'warn', x: sx, y: sy, hits: a.hits, twin: isTwin, from: [sx, sy], dirX: isTwin ? -dirX : dirX }, box: null };
      }
      if (uu < WARN + dur) {
        const reach = speed * (uu - WARN) * (isTwin ? -1 : 1);
        const x = (isTwin ? to[0] : from[0]) + reach * dirX;
        const y = isTwin ? to[1] : from[1];
        return { view: { kind: 'boss', phase: 'charge', x, y, hits: a.hits, twin: isTwin }, box: boxAround(x, y - 0.5, 0.9, 0.55), x, y };
      }
      return { view: { kind: 'boss', phase: 'idle', x: isTwin ? to[0] : from[0], y: isTwin ? to[1] : from[1], hits: a.hits, twin: isTwin }, box: null };
    };
    const main = one(u, false);
    const twin = p.twin ? one(twinU, true) : null;
    a.phase = main.view.phase;
    if (main.x != null) { a.x = main.x; a.y = main.y; } else { a.x = main.view.x; a.y = main.view.y; }
    a.view = main.view;
    if (twin) a.viewTwin = twin.view;
    else a.viewTwin = null;
    if (main.box) boxes.push(main.box);
    if (twin && twin.box) boxes.push(twin.box);
    if (twin && twin.x != null) { a.twinX = twin.x; a.twinY = twin.y; }
    return boxes.length ? unionBox(boxes) : null;
  }
  if (p.kind === 'legs') {
    // §9 The Compass King: he stands on his compass legs and stamps them round. One leg in phase 1,
    // two turning opposite ways in phase 3; ink anywhere on a leg jams the whole compass.
    const pivot = [a.x, p.pivotY ?? 2];
    const legs = p.legs || [{ len: 6.5, degPerSec: 40, dir: 1 }];
    const segs = legs.map((l, i) => armSeg(a, pivot, l.len ?? 6.5,
      (l.start ?? i * 180) + a.t * (l.degPerSec ?? 40) * (l.dir ?? 1)));
    a.view = { kind: 'boss', phase: 'legs', x: a.x, y: FLOOR, hits: a.hits, segs, art: a.def.art || 'compass', pivot };
    const armBox = unionBox(segs.map((sg) => ({
      x0: Math.min(sg.ax, sg.bx) - 0.15, x1: Math.max(sg.ax, sg.bx) + 0.15,
      y0: Math.min(sg.ay, sg.by) - 0.15, y1: Math.max(sg.ay, sg.by) + 0.15,
    })));
    // Circles he draws become ink walls for six seconds at a time.
    if (p.rings && p.rings.cells) {
      const every = p.rings.every ?? 12, liveFor = p.rings.live ?? 6;
      const live = mod(a.t, every) < liveFor;
      if (a.ringLive !== live) {
        if (!a.ringBase) a.ringBase = captureCells(dir.level, p.rings.cells);
        a.ringLive = live;
        setCells(state, p.rings.cells, 'i', a.ringBase, live);
        dir.events.push(live ? 'draw' : 'rub');
      }
      a.view.rings = { cells: p.rings.cells, live: !!a.ringLive, p: mod(a.t, every) / every };
    }
    if (a.jam && a.frozen <= 0) {
      const q = inkContact(state, armBox);
      if (q) {
        consumeInk(state, q.x, q.y);
        a.frozen = JAM_FREEZE; a.dazed = JAM_FREEZE;
        dir.events.push('jam');
        return null;
      }
    }
    if (a.frozen > 0) return null;
    for (const key of ['pencil', 'eraser']) {
      const pl = state.players[key];
      if (!pl || pl.dead) continue;
      for (const sg of segs) {
        if (segDist(pl.x, pl.y - BODY_TOP / 2, sg.ax, sg.ay, sg.bx, sg.by) < 0.15 + BODY_HALF - SHRINK) {
          kill(state); dir.events.push('hit'); return null;
        }
      }
    }
    return boxAround(a.x, FLOOR - 1, 1.2, 1);
  }
  // A joined chop: warn over the nearer player, then come down on them. A phase with `xs` throws at
  // its own spots in turn instead ("drop at x 6, 12, 18 in turn").
  const every = p.every || 3, w = p.w ?? 2.4;
  const cycle = Math.floor(a.t / every);
  if (cycle !== a.cycle) {
    a.cycle = cycle;
    if (p.xs) {
      a.targetX = p.xs[cycle % p.xs.length];
    } else {
      const pp = state.players.pencil, ep = state.players.eraser;
      const tx = (pp && !pp.dead && (!ep || ep.dead || Math.abs(pp.x - a.x) < Math.abs(ep.x - a.x))) ? pp.x : ep.x;
      a.targetX = tx;
    }
  }
  const u = mod(a.t, every);
  if (u < WARN) {
    a.phase = 'warn';
    a.view = { kind: 'boss', phase: 'chopWarn', x: a.def.weak.x, y: a.def.weak.y, hits: a.hits, targetX: a.targetX, w, p: u / WARN };
    return null;
  }
  if (u < WARN + FALL_TIME) {
    const f = (u - WARN) / FALL_TIME;
    const bottom = 1 + (FLOOR - 1) * f;
    a.x = a.targetX; a.y = bottom;
    a.phase = 'chop';
    a.view = { kind: 'boss', phase: 'chop', x: a.x, y: a.y, hits: a.hits, w, targetX: a.targetX };
    return boxAround(a.x, bottom - 0.5, w / 2, 0.5);
  }
  a.phase = 'chopHold';
  a.view = { kind: 'boss', phase: 'chopHold', x: a.targetX, y: FLOOR, hits: a.hits, w, targetX: a.targetX };
  return boxAround(a.targetX, FLOOR - 0.5, w / 2, 0.5);
}

function unionBox(boxes) {
  return {
    x0: Math.min(...boxes.map((b) => b.x0)), x1: Math.max(...boxes.map((b) => b.x1)),
    y0: Math.min(...boxes.map((b) => b.y0)), y1: Math.max(...boxes.map((b) => b.y1)),
  };
}

// ---------------------------------------------------------------- contact, zones, wells

function hitPlayers(state, dir, box, what) {
  // A preview warms the actor clock without a live cast, so it can skip contact.
  if (dir.ghost) return;
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (boxesOverlap(box, bodyBox(p))) { kill(state); dir.events.push('hit'); return; }
  }
}

// An eraser rub: wet actors within 1.5 die, glue patches within 1.5 come off, and a dazed boss's
// rivet takes the hit.
// A frozen `step` fly can be stood on (§7). Returns the surface y for a body at x, or null.
export function standableUnder(state, x, feetY) {
  const dir = state.dir;
  if (!dir || !dir.actors.length) return null;
  for (const a of dir.actors) {
    if (!a.step || a.dead || a.frozen <= 0 || !a.box) continue;
    if (x < a.box.x0 - 0.05 || x > a.box.x1 + 0.05) continue;
    // Step up onto it from as much as a tile below, or land on it from above.
    if (feetY >= a.box.y0 - 0.06 && feetY <= a.box.y0 + 1.05) return a.box.y0;
  }
  return null;
}

export function rubActors(state, point) {
  const dir = state.dir;
  if (!dir) return { killed: 0, hits: 0 };
  let killed = 0, hits = 0;
  for (const a of dir.actors) {
    if (a.kind === 'blot') {
      if (!a.drawn || a.spent) continue;
      for (const [x, y] of a.def.cells) {
        if (Math.hypot(point.x - (x + 0.5), point.y - (y + 0.5)) <= WET_REACH) {
          a.drawn = false; a.spent = true; a.erased = 1;
          setCells(state, a.def.cells, a.def.code || 'i', a.base, false);
          dir.events.push('rub');
          hits++;
          break;
        }
      }
      continue;
    }
    if (a.kind === 'zone') {
      if (!a.rubbed && nearRect(point, a.def.x0, a.def.x1, FLOOR) ) a.rubbed = true;
      continue;
    }
    if (!a.wet || a.dead) continue;
    if (a.kind === 'boss') {
      if (a.dazed <= 0) continue;
      const w = { x: a.x, y: a.def.weak.y };
      if (Math.hypot(point.x - w.x, point.y - w.y) <= WET_REACH) { a.hits++; hits++; a.dazed = 0; a.t = 0; a.cycle = -1; }
      continue;
    }
    if (a.box && nearBox(point, a.box, WET_REACH)) { a.dead = true; killed++; }
  }
  return { killed, hits };
}

function nearRect(p, x0, x1, y) {
  return p.x > x0 - WET_REACH && p.x < x1 + WET_REACH && Math.abs(p.y - y) < 2.5;
}
function nearBox(p, b, r) {
  const cx = Math.max(b.x0, Math.min(p.x, b.x1));
  const cy = Math.max(b.y0, Math.min(p.y, b.y1));
  return Math.hypot(p.x - cx, p.y - cy) <= r;
}

// Belts carry, glue drags. Called after the characters have moved.
export function applyZones(state, dt) {
  const dir = state.dir;
  if (!dir || !dir.actors.length) return;
  for (const a of dir.actors) {
    if (a.kind !== 'zone') continue;
    const kind = a.def.zoneKind || a.def.zone || 'belt';
    for (const key of ['pencil', 'eraser']) {
      const p = state.players[key];
      if (!p || p.dead) continue;
      if (p.x < a.def.x0 || p.x > a.def.x1) continue;
      if (kind === 'belt') {
        // A belt carries, but never into a wall: a body pushed inside a solid could not walk out.
        const nx = p.x + (a.v ?? a.def.v ?? 1) * dt;
        if (!collidesBox(state, nx, p.y)) p.x = nx;
        continue;
      }
      if (!a.rubbed && dir.prev) {
        // Glue halves walk speed until the eraser rubs it off: keep half of the step just taken.
        const from = dir.prev[key];
        p.x = from + (p.x - from) * 0.5;
      }
    }
  }
}

function stepWells(state, dir, dt) {
  if (!dir.wells.length) return;
  if (!state.meters) return;
  for (const w of dir.wells) {
    w.cd = Math.max(0, w.cd - dt);
    if (w.cd > 0) continue;
    for (const key of ['pencil', 'eraser']) {
      const p = state.players[key];
      if (!p || p.dead) continue;
      if (Math.abs(p.x - (w.x + 0.5)) < 0.8 && p.y > FLOOR - 1.2) {
        state.meters.pencil = Math.min(state.meters.pencilMax, state.meters.pencil + 2);
        state.meters.eraser += 1;
        w.cd = INKWELL_EVERY;
        dir.events.push('inkwell');
        break;
      }
    }
  }
}

function mod(v, m) { return ((v % m) + m) % m; }
