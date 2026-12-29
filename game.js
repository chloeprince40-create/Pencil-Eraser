// Game state and turn loop for Pencil & Eraser. The TV runs this module; the Worker never does.
// Collision, movement and switches live in physics.js. This file owns the level state,
// the death/win flow, doors, and scoring.

import { kill, crushedInGate, movePlayer, handlePortals, handleSwitches, handleFallingPlatforms,
         tileSolidAt, computeSafeCells } from './physics.js';

export { distToStrokes, collidesBox, eraseInkCircle, erasePaperTiles } from './physics.js';

// Timed gates ('t') are open for TG_HALF seconds, then shut for TG_HALF seconds, and so on.
export const TG_HALF = 2.0;

export function initState(level) {
  const grid = level.tiles.map((row) => (typeof row === "string" ? row.split("") : row.slice()));
  const switches = (level.switches || []).map((s) => ({
    id: s.id, plate: s.plate.slice(), owner: s.owner,
    gates: s.gates.map((g) => g.slice()), open: false,
  }));
  // convert predefined 'i' tiles into ink strokes? Keep as solid tiles for collision; also add as stroke polylines for rendering consistency.
  const inkStrokes = [];
  // build strokes from contiguous 'i' tiles horizontally/vertically? Simple: each 'i' tile becomes a small horizontal segment.
  for (let y = 0; y < (level.height || grid.length); y++) {
    for (let x = 0; x < (level.width || (grid[y] ? grid[y].length : 0)); x++) {
      if (grid[y][x] === "i") {
        inkStrokes.push([{ x: x + 0.15, y: y + 0.5 }, { x: x + 0.85, y: y + 0.5 }]);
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
    meters: { pencil: 5, eraser: 4 },
    drawHeld: false, drawAnchorX: null, drawAnchorY: null, drawPointCount: 0, activeStrokeIndex: -1, inkEmptyNotified: false,
    rubHeld: false, rubAnchorX: null, rubAnchorY: null, rubPointCount: 0, dustEmptyNotified: false,
    inkStrokes,
    time: 0, won: false, winTimer: 0, dead: false, deathTimer: 0, paused: false, prevPause: false,
    standingOnF: new Set(), events: [],
  };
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
  state.tgOpen = Math.floor(state.time / TG_HALF) % 2 === 0;
  if (!state.tgOpen) {
    for (const key of ["pencil", "eraser"]) {
      if (!state.players[key].dead && crushedInGate(state, state.players[key])) kill(state);
    }
    if (state.dead) return state;
  }
  const pIn = (inputs && inputs.pencil) || {};
  const eIn = (inputs && inputs.eraser) || {};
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
  handlePortals(state);
  handleSwitches(state);
  handleFallingPlatforms(state, dt);
  const pencilIn = inDoor(state, state.players.pencil, state.level.pencilDoor);
  const eraserIn = inDoor(state, state.players.eraser, state.level.eraserDoor);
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
