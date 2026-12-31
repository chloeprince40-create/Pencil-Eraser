// Game state and turn loop for Pencil & Eraser. The TV runs this module; the Worker never does.
// Collision, movement and switches live in physics.js. This file owns the level state,
// the death/win flow, doors, and scoring.

import { kill, crushedInGate, movePlayer, handlePortals, handleSwitches, handleFallingPlatforms,
         tileSolidAt, computeSafeCells, eraseInkCircle, erasePaperTiles, distToStrokes } from './physics.js';
import { createDirector, stepActors, applyZones, rubActors, standableUnder } from './director.js';
import { clockAt } from './showpiece.js';

export { distToStrokes, collidesBox, eraseInkCircle, erasePaperTiles } from './physics.js';

// Timed gates ('t') are open for TG_HALF seconds, then shut for TG_HALF seconds, and so on.
export const TG_HALF = 2.0;

// Drawing limits. The TV is the only place strokes take effect, so the rules live here.
export const STROKE_POINT_LIMIT = 400;   // matches protocol LIMITS.strokePoints
export const DRAW_REACH = 6;             // a stroke only counts within this distance of its character (the pad shows 5 tiles each way, plus slack)
// One stroke may lay at most this much line (in tiles). A straight line of normal length, such as a
// four-tile bridge, must take two strokes, with the Pencil moved between them.
export const MAX_STROKE_INK = 2.5;
export const ERASE_RADIUS = 1.5;
export const ERASER_DAB_COST = 0.25;     // dust charged for each rub, however short
export const INK_REFUND = 0.5;           // share of a rubbed-out pencil line that returns as ink
export const DEFAULT_INK = 4;            // ink budget for a level that does not set its own
export const DEFAULT_DUST = 4;           // eraser dust for a level that does not set its own
// Half-size of a character's body plus the ink radius: ink must stay out of this zone.
const BODY_HALF_W = 0.29, BODY_TOP = 0.89, BODY_FEET = 0.02, ZONE_PAD = 0.2;

// True when a straight segment passes through a character's body zone (sampled every 0.05 tile).
export function segmentHitsBody(state, a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.05));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (inBodyZone(state, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return true;
  }
  return false;
}

// True when (x, y) is inside a character's body zone, above its feet. Ink on the floor
// under the feet is still allowed, because that is how a body walks up a ramp.
export function inBodyZone(state, x, y) {
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (Math.abs(x - p.x) <= BODY_HALF_W + ZONE_PAD && y >= p.y - BODY_TOP - ZONE_PAD && y <= p.y - BODY_FEET) return true;
  }
  return false;
}

// A stroke point 0.49 to 0.84 tile to the side of a body is refused when it would wedge the body:
// if a solid (wall, tile or ink) stands on the far side, the room left between the body and the
// new line must be at least WEDGE_ROOM. A body with less room can move about 0.05 tile and is stuck.
// Walls are fixed, so this is checked at the moment the line is drawn.
const WEDGE_ROOM = 0.35;
const WEDGE_OUTER = 0.84;   // ink farther than this from the centre never wedges a body
function wedgesBody(state, pt) {
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    const dx = pt.x - p.x, ad = Math.abs(dx);
    if (ad <= BODY_HALF_W + ZONE_PAD || ad > WEDGE_OUTER) continue;
    if (pt.y < p.y - BODY_TOP - ZONE_PAD || pt.y > p.y - BODY_FEET) continue;
    const dir = dx > 0 ? -1 : 1;
    // Distance to the nearest solid on the far side, at three heights of the body.
    let far = Infinity;
    for (const hy of [0.2, 0.5, 0.8]) {
      const y = p.y - hy;
      for (let s = 0.25; s <= far && s <= 3; s += 0.01) {
        const x = p.x + dir * s;
        if (tileSolidAt(state, x, y) || distToStrokes(state, x, y) <= 0.2) { far = Math.min(far, s); break; }
      }
    }
    if (!Number.isFinite(far)) continue;
    // Room = how far the body can move between the far solid and the new line.
    const room = (ad - ZONE_PAD) - BODY_HALF_W + far - BODY_HALF_W;
    if (room < WEDGE_ROOM) return true;
  }
  return false;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// Applies one stroke from a phone to the TV state. Returns { ok, reason?, points, ink, dust }.
// Invalid input is rejected whole (never coerced to 0). A valid stroke keeps the longest prefix
// that stays inside the level and within reach of the character; the rest is dropped.
export function applyStrokeToState(state, slot, stroke) {
  const none = { ok: true, points: 0, ink: 0, dust: 0 };
  if (!Array.isArray(stroke) || stroke.length === 0) return { ok: false, reason: 'empty_stroke' };
  if (stroke.length > STROKE_POINT_LIMIT) return { ok: false, reason: 'stroke_too_long' };
  const pts = [];
  for (const raw of stroke) {
    if (!raw || typeof raw !== 'object' || !isNum(raw.x) || !isNum(raw.y)) return { ok: false, reason: 'bad_coord' };
    pts.push({ x: raw.x, y: raw.y });
  }
  const who = state.players[slot === 0 ? 'pencil' : 'eraser'];
  const usable = [];
  for (const p of pts) {
    const inside = p.x >= 0 && p.x <= state.width && p.y >= 0 && p.y <= state.height;
    // Points before the stroke enters the level are skipped (a drag that starts in the blank
    // paper under the floor still counts); once it has started, leaving the level ends it.
    if (!inside) { if (usable.length === 0) continue; break; }
    if (Math.hypot(p.x - who.x, p.y - who.y) > DRAW_REACH) break;
    usable.push(p);
  }
  if (usable.length === 0) return none;

  if (slot === 0) {
    // Pencil: lines of at least two points, paying ink for their length. Ink never goes inside
    // either character (a line through a body would trap it), so the stroke is cut at the bodies.
    let ink = state.meters.pencil;
    let strokeLeft = MAX_STROKE_INK;
    const lines = [];
    let line = null;
    for (const p of usable) {
      if (inBodyZone(state, p.x, p.y) || wedgesBody(state, p)) { line = null; continue; }
      if (!line) { line = [p]; lines.push(line); continue; }
      const prev = line[line.length - 1];
      const seg = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (seg < 1e-9) continue;
      if (seg > ink + 1e-9 || seg > strokeLeft + 1e-9) break;
      // The segment itself must stay clear of the bodies, not just its end points.
      if (segmentHitsBody(state, prev, p)) { line = null; continue; }
      ink -= seg; strokeLeft -= seg; line.push(p);
    }
    const kept = lines.filter((l) => l.length >= 2);
    if (kept.length === 0) return none;
    for (const l of kept) state.inkStrokes.push(l);
    const spent = state.meters.pencil - ink;
    state.meters.pencil = Math.max(0, ink);
    return { ok: true, points: kept.reduce((n, l) => n + l.length, 0), ink: spent, dust: 0 };
  }

  // Eraser: every rub pays a fixed dab cost, then the length of the stroke.
  let dust = state.meters.eraser;
  if (dust < ERASER_DAB_COST) return none;
  dust -= ERASER_DAB_COST;
  const rubbed = [usable[0]];
  for (let i = 1; i < usable.length; i++) {
    const prev = rubbed[rubbed.length - 1], p = usable[i];
    const seg = Math.hypot(p.x - prev.x, p.y - prev.y);
    if (seg > dust) break;
    dust -= seg; rubbed.push(p);
  }
  let refund = 0;
  for (const p of rubbed) {
    refund += eraseInkCircle(state, p.x, p.y, ERASE_RADIUS);
    erasePaperTiles(state, p.x, p.y, ERASE_RADIUS);
    // §7: rubbing kills wet things, and glue comes off the floor the same way.
    const wetHit = rubActors(state, p);
    if (wetHit.killed || wetHit.hits) state.events.push('wet');
  }
  // Rubbing the pencil's own lines gives back half their ink (level ink gives nothing).
  if (refund > 0) state.meters.pencil = Math.min(state.meters.pencilMax, state.meters.pencil + refund * INK_REFUND);
  const spent = state.meters.eraser - dust;
  state.meters.eraser = dust;
  return { ok: true, points: rubbed.length, ink: 0, dust: spent, refund };
}

export function initState(level) {
  const grid = level.tiles.map((row) => (typeof row === "string" ? row.split("") : row.slice()));
  const switches = (level.switches || []).map((s) => ({
    id: s.id, plate: s.plate.slice(), owner: s.owner,
    plates: (s.plates && s.plates.length ? s.plates : [s.plate]).map((q) => q.slice()),
    gates: s.gates.map((g) => g.slice()), open: false,
  }));
  // convert predefined 'i' tiles into ink strokes? Keep as solid tiles for collision; also add as stroke polylines for rendering consistency.
  const inkStrokes = [];
  // build strokes from contiguous 'i' tiles horizontally/vertically? Simple: each 'i' tile becomes a small horizontal segment.
  for (let y = 0; y < (level.height || grid.length); y++) {
    for (let x = 0; x < (level.width || (grid[y] ? grid[y].length : 0)); x++) {
      if (grid[y][x] === "i") {
        const seg = [{ x: x + 0.15, y: y + 0.5 }, { x: x + 0.85, y: y + 0.5 }];
        seg.fixed = true; // level ink: erasing it gives no refund
        inkStrokes.push(seg);
      }
    }
  }
  return {
    level, grid, width: level.width, height: level.height,
    players: {
      pencil: { x: level.pencilStart[0] + 0.5, y: level.pencilStart[1], vx: 0, vy: 0, facing: 1, onGround: true, dead: false },
      eraser: { x: level.eraserStart[0] + 0.5, y: level.eraserStart[1], vx: 0, vy: 0, facing: 1, onGround: true, dead: false },
    },
    switches, openGates: new Set(), fallTimers: {}, tgOpen: true,
    meters: { pencil: inkBudget(level), pencilMax: inkBudget(level), eraser: dustBudget(level) },
    drawHeld: false, drawAnchorX: null, drawAnchorY: null, drawPointCount: 0, activeStrokeIndex: -1, inkEmptyNotified: false,
    rubHeld: false, rubAnchorX: null, rubAnchorY: null, rubPointCount: 0, dustEmptyNotified: false,
    inkStrokes,
    dir: createDirector(level),
    // §5: the stage's lost frame — one glowing film cell, past the last door. Touching it keeps it.
    frame: level.frame ? { x: level.frame[0], y: level.frame[1], found: false } : null,
    time: 0, won: false, winTimer: 0, dead: false, deathTimer: 0, paused: false, prevPause: false,
    standingOnF: new Set(), events: [],
  };
}

export function dustBudget(level) {
  return Number.isFinite(level.dust) && level.dust > 0 ? level.dust : DEFAULT_DUST;
}

export function inkBudget(level) {
  return Number.isFinite(level.ink) && level.ink > 0 ? level.ink : DEFAULT_INK;
}

function resetLevel(state) { Object.assign(state, initState(state.level)); }

function inDoor(state, p, door) {
  if (!door) return false;
  return Math.abs(p.x - (door[0] + 0.5)) < 0.6 && Math.abs(p.y - door[1]) < 0.9;
}

function resetPlayersKeepInk(state) {
  const ps = state.level.pencilStart;
  const es = state.level.eraserStart;
  const pp = state.players.pencil;
  pp.x = ps[0] + 0.5; pp.y = ps[1]; pp.vx = 0; pp.vy = 0; pp.onGround = true; pp.dead = false;
  const ep = state.players.eraser;
  ep.x = es[0] + 0.5; ep.y = es[1]; ep.vx = 0; ep.vy = 0; ep.onGround = true; ep.dead = false;
}

function fellTooFar(state, key) {
  const p = state.players[key];
  const door = key === "pencil" ? state.level.pencilDoor : state.level.eraserDoor;
  const doorY = (door && typeof door[1] === "number") ? door[1] : (key === "pencil" ? state.level.pencilStart[1] : state.level.eraserStart[1]);
  const floorLine = state.height;
  // Allow standing on the door row: only reset when the player falls more than 0.5 below the door.
  return p.y > floorLine || (p.y - doorY) > 0.5;
}

// §5: a lost frame is picked up by either player walking over it. It is 0.6 of a tile across and sits
// at floor level, so a body passing within half a tile takes it. It is a keepsake, not a gate: the
// stage still ends at the doors, so going back for it costs time and nothing else.
export function collectFrame(state) {
  const f = state.frame;
  if (!f || f.found) return false;
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    if (Math.abs(p.x - f.x) <= 0.5 && Math.abs(p.y - f.y) <= 1.2) {
      f.found = true;
      // No simulation event: a pickup changes nothing physical, and the digest stays about physics.
      // The screen sees it on state.frame and announces it there.
      return true;
    }
  }
  return false;
}

export function step(state, inputs, dt) {
  state.events = [];
  if (state.paused) return state;
  if (state.won) return state;
  const pauseReq = !!(inputs && (inputs.pause || (inputs.pencil && inputs.pencil.pause) || (inputs.eraser && inputs.eraser.pause)));
  if (pauseReq && !state.prevPause) {
    state.paused = true; state.prevPause = true; return state;
  }
  state.prevPause = pauseReq;
  if (state.dead) {
    state.deathTimer -= dt;
    if (state.deathTimer <= 0) resetLevel(state);
    return state;
  }
  state.time += dt;
  // §7: actors move on the level clock, before the characters do, so belts and glue can compare
  // against where the characters were a moment ago.
  stepActors(state, dt);
  // A few actor events are things the screen and the speakers answer: the drawer jumps when a button
  // lands on it, and a jam gets its own sting.
  if (state.dir && state.dir.events && state.dir.events.length) {
    for (const ev of state.dir.events) if (ev === 'stomp' || ev === 'jam') state.events.push(ev);
  }
  if (state.dead) return state;
  // A level may put its timed gates on the music: §8's cuckoo houses slam on the waltz bar.
  const tgHalf = state.level.tgHalf || TG_HALF;
  state.tgOpen = Math.floor(state.time / tgHalf) % 2 === 0;
  if (!state.tgOpen) {
    for (const key of ["pencil", "eraser"]) {
      if (!state.players[key].dead && crushedInGate(state, state.players[key])) kill(state);
    }
    if (state.dead) return state;
  }
  let pIn = (inputs && inputs.pencil) || {};
  let eIn = (inputs && inputs.eraser) || {};
  // §8.2: the falling HUD clock knocks Tilly and Mo off their feet. A stun eats their input, so the
  // beat lands the same way in play, in a plan and in a headless test.
  if (state.level.showpiece === 'clock') {
    const clock = clockAt(state.time);
    if (clock.stun > 0) { pIn = {}; eIn = {}; }
    if (clock.thud && state.lastThud !== clock.thud) { state.lastThud = clock.thud; state.events.push('thud'); }
  }
  let fell = false;
  movePlayer(state, state.players.pencil, pIn, dt);
  if (state.dead) return state;
  if (fellTooFar(state, "pencil")) { resetPlayersKeepInk(state); state.events.push("fall"); fell = true; }
  if (!fell) {
    const pp = state.players.pencil;
    const ixp = Math.floor(pp.x), iyp = Math.floor(pp.y);
    const onTileP = ixp >= 0 && ixp < state.width && iyp >= 0 && iyp < state.height && tileSolidAt(state, ixp + 0.5, iyp + 0.5);
    if (onTileP && pp.y > state.level.pencilStart[1] + 0.5) {
      const safe = computeSafeCells(state);
      if (!safe.has(ixp + "," + iyp)) { resetPlayersKeepInk(state); state.events.push("fall"); fell = true; }
    }
  }
  if (!fell) {
    movePlayer(state, state.players.eraser, eIn, dt);
    if (state.dead) return state;
    if (fellTooFar(state, "eraser")) { resetPlayersKeepInk(state); state.events.push("fall"); fell = true; }
  }
  if (!fell) {
    const ep = state.players.eraser;
    const ixe = Math.floor(ep.x), iye = Math.floor(ep.y);
    const onTileE = ixe >= 0 && ixe < state.width && iye >= 0 && iye < state.height && tileSolidAt(state, ixe + 0.5, iye + 0.5);
    if (onTileE && ep.y > state.level.eraserStart[1] + 0.5) {
      const safe = computeSafeCells(state);
      if (!safe.has(ixe + "," + iye)) { resetPlayersKeepInk(state); state.events.push("fall"); fell = true; }
    }
  }
  if (fell) { state.winTimer = 0; return state; }
  // §7: a frozen `step` fly can be stood on, which is what "ride on it" means.
  for (const key of ['pencil', 'eraser']) {
    const p = state.players[key];
    if (!p || p.dead) continue;
    const surface = standableUnder(state, p.x, p.y);
    if (surface != null && p.y >= surface - 0.06 && p.y <= surface + 1.05) {
      if (p.y > surface || p.vy >= 0) { p.y = surface; p.vy = 0; p.onGround = true; }
    }
  }
  applyZones(state, dt);
  handlePortals(state);
  handleSwitches(state);
  handleFallingPlatforms(state, dt);
  collectFrame(state);
  const locked = !!(state.dir && state.dir.doorsLocked);
  const pencilIn = !locked && inDoor(state, state.players.pencil, state.level.pencilDoor);
  const eraserIn = !locked && inDoor(state, state.players.eraser, state.level.eraserDoor);
  if (pencilIn && eraserIn) {
    state.winTimer += dt;
    if (state.winTimer >= 0.2) { state.won = true; state.events.push("clear"); }
  } else {
    state.winTimer = 0;
  }
  return state;
}

export function starsFor(level, time) {
  const par = level.par || 60;
  if (time < par) return 3;
  if (time < par + 30) return 2;
  return 1;
}
