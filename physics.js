// Physics for Pencil & Eraser: tile and ink collision, movement, portals, switches, falling tiles.
// Pure functions over the simulation state built by game.js. This module does not import game.js,
// so game.js can depend on it without a cycle.
//
// Coordinates: one unit is one tile. A player's box is 0.58 wide and 0.89 tall, with its feet at y.
// Tile codes are documented in levels.js.

export const GRAVITY = 22;
export const WALK_SPEED = 3;
// Drawn ink up to this far above the feet is a ramp the body walks up (see inkSurfaceY in movePlayer).
// Ink higher than this blocks sideways movement. Keep in sync with the snap window in moveSubstep.
export const STEP_UP = 0.35;
// Radius around a stroke's centre line that counts as solid ink.
const INK_RADIUS = 0.2;
// Largest move, in tiles, made in one collision substep. Longer moves are split so a body can
// never pass through a floor or wall in a single step.
export const MAX_SUBSTEP = 0.2;
// A walker stuck against pencil ink hops by itself. It must keep pressing into the ink for STUCK_HOP_S,
// on the ground; the hop is HOP_V up (about 1.8 tile). Walking is held only while the body still overlaps the ink.
export const STUCK_HOP_S = 0.3;
export const HOP_V = 9;
export const HOP_HOLD_S = 0.16;
// Ink that is too tall or too steep to clear turns the stuck hop into a loop, and a looping hop
// swallows walking, which reads as "the controls stopped working". Give up after two tries.
export const MAX_HOP_TRIES = 2;
export const HOP_GIVE_UP_S = 1.2;

function isSolidTile(state, code, x, y) {
  if (code === "#" || code === "p" || code === "f" || code === "i" || code === "o" || code === "=" || code === "b") return true;
  if (code === "g") {
    const key = x + "," + y;
    return !state.openGates.has(key);
  }
  if (code === "t") return !state.tgOpen;
  return false;
}

export function tileSolidAt(state, x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || ix >= state.width || iy < 0) return true;
  if (iy >= state.height) return false;
  const code = state.grid[iy][ix];
  return isSolidTile(state, code, ix, iy);
}

export function distToStrokes(state, x, y) {
  let best = Infinity;
  for (const stroke of state.inkStrokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      const a = stroke[i], b = stroke[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy + 1e-9)));
      const px = a.x + t * dx, py = a.y + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (d < best) best = d;
    }
  }
  return best;
}

function inkSolidAt(state, x, y) {
  if (state.inkStrokes.length === 0) return false;
  return distToStrokes(state, x, y) <= 0.2;
}

function inkSurfaceY(state, x) {
  let best = null, bestDist = Infinity;
  for (const stroke of state.inkStrokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      const a = stroke[i], b = stroke[i + 1];
      const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
      if (x < minX - 0.3 || x > maxX + 0.3) continue;
      const dx = b.x - a.x;
      let t = dx === 0 ? 0 : (x - a.x) / dx;
      t = Math.max(0, Math.min(1, t));
      const px = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const d = Math.abs(px - x);
      if (d < bestDist) { bestDist = d; best = y; }
    }
  }
  return best;
}

function solidAt(state, x, y) {
  if (tileSolidAt(state, x, y)) return true;
  return inkSolidAt(state, x, y);
}

function collidesBoxTiles(state, x, y) {
  const left = x - 0.29, right = x + 0.29, top = y - 0.89, bottom = y - 0.15;
  for (let iy = Math.floor(top); iy <= Math.floor(bottom); iy++) {
    for (let ix = Math.floor(left); ix <= Math.floor(right); ix++) {
      if (ix < 0 || ix >= state.width || iy < 0) return true;
      if (iy >= state.height) continue;
      if (tileSolidAt(state, ix + 0.5, iy + 0.5)) return true;
    }
  }
  return false;
}

function inBounds(state, x, y) {
  return x >= 0 && x < state.width && y >= 0 && y < state.height;
}

export function collidesBox(state, x, y) {
  const left = x - 0.29, right = x + 0.29, top = y - 0.89, bottom = y - 0.01;
  // tile cells
  for (let iy = Math.floor(top); iy <= Math.floor(bottom); iy++) {
    for (let ix = Math.floor(left); ix <= Math.floor(right); ix++) {
      if (ix < 0 || ix >= state.width || iy < 0) return true;
      if (iy >= state.height) continue;
      if (tileSolidAt(state, ix + 0.5, iy + 0.5)) return true;
    }
  }
  // ink strokes: only the bottom band counts as landing surface
  const step = 0.18;
  const inkTop = Math.max(top, bottom - 0.15);
  for (let yy = inkTop; yy <= bottom; yy += step) {
    for (let xx = left; xx <= right; xx += step) {
      if (inkSolidAt(state, xx, yy)) return true;
    }
  }
  return false;
}

// Drawn ink as a sideways obstacle. Ink within STEP_UP of the feet is a ramp, and the surface
// snapping in moveSubstep walks the body up it. Only ink higher than that blocks the way.
// The band's lower edge sits INK_RADIUS below the step limit, so ink whose solid radius reaches
// into the body is caught exactly when it is above the step.
export function inkBlocksSide(state, x, y) {
  if (state.inkStrokes.length === 0) return false;
  const left = x - 0.29, right = x + 0.29, top = y - 0.85, bottom = y - STEP_UP - INK_RADIUS;
  const step = 0.18;
  for (let yy = top; yy <= bottom + 1e-9; yy += step) {
    for (let xx = left; xx <= right + 1e-9; xx += step) {
      if (inkSolidAt(state, xx, yy)) return true;
    }
  }
  return false;
}

export function kill(state) {
  if (state.dead || state.won) return;
  state.dead = true; state.deathTimer = 0.5; state.events.push("death");
}

// A timed gate that shuts on a player crushes them.
export function crushedInGate(state, p) {
  const x0 = Math.floor(p.x - 0.29), x1 = Math.floor(p.x + 0.29);
  const y0 = Math.floor(p.y - 0.89), y1 = Math.floor(p.y - 0.15);
  for (let iy = Math.max(0, y0); iy <= Math.min(state.height - 1, y1); iy++) {
    for (let ix = Math.max(0, x0); ix <= Math.min(state.width - 1, x1); ix++) {
      if (state.grid[iy][ix] === "t") return true;
    }
  }
  return false;
}

// Portals: 'n' and 'm' cells link to each other. Stepping into one moves the player to the
// other, feet on the bottom edge of its cell. A player must leave the portal before it can fire again.
function portalPartner(state, code) {
  const want = code === "n" ? "m" : code === "m" ? "n" : null;
  if (!want) return null;
  for (let iy = 0; iy < state.height; iy++) {
    for (let ix = 0; ix < state.width; ix++) {
      if (state.grid[iy][ix] === want) return [ix, iy];
    }
  }
  return null;
}

export function handlePortals(state) {
  for (const key of ["pencil", "eraser"]) {
    const p = state.players[key];
    if (p.dead) continue;
    const ix = Math.floor(p.x), iy = Math.floor(p.y - 0.5);
    const code = iy >= 0 && iy < state.height && ix >= 0 && ix < state.width ? state.grid[iy][ix] : ".";
    if (code !== "n" && code !== "m") { p.portalLock = false; continue; }
    if (p.portalLock) continue;
    const dest = portalPartner(state, code);
    if (!dest) continue;
    const nx = dest[0] + 0.5, ny = dest[1] + 1;
    if (collidesBox(state, nx, ny)) continue;
    p.x = nx; p.y = ny; p.vy = 0; p.onGround = false;
    p.portalLock = true;
    state.events.push("portal");
  }
}

// One-way ledges ('u') are solid only when a player lands on them from above.
// Returns the ledge row when the feet cross (or already rest on) its top edge this step.
function oneWayRowFor(state, x, y, ny) {
  const ixL = Math.floor(x - 0.29), ixR = Math.floor(x + 0.29);
  const r0 = Math.max(0, Math.floor(y) - 1), r1 = Math.min(state.height - 1, Math.floor(ny) + 1);
  for (let r = r0; r <= r1; r++) {
    if (y > r + 0.05) continue;   // feet already below this ledge's top
    if (ny < r - 0.001) continue; // not reached this step
    for (let ix = ixL; ix <= ixR; ix++) {
      if (ix >= 0 && ix < state.width && state.grid[r][ix] === "u") return r;
    }
  }
  return null;
}

// Moves a player for one frame of length dt, split into substeps so no move exceeds MAX_SUBSTEP.
export function movePlayer(state, p, input, dt) {
  if (!(dt > 0)) return;
  const fastest = Math.max(Math.abs(p.vy) + GRAVITY * dt, WALK_SPEED) * dt;
  const n = Math.min(8, Math.max(1, Math.ceil(fastest / MAX_SUBSTEP)));
  const sub = dt / n;
  for (let i = 0; i < n; i++) {
    if (p.dead) return;
    moveSubstep(state, p, input, sub);
  }
}

function moveSubstep(state, p, input, dt) {
  const speed = WALK_SPEED;
  let want = 0;
  if (input.left) want -= 1;
  if (input.right) want += 1;
  if (want !== 0) p.facing = want > 0 ? 1 : -1;
  // For the first HOP_HOLD_S of an ink hop, walking is held: beside the stroke, drifting would press
  // the body into its cap and the rise would stall. The hold is time-boxed, and the give-up rule
  // below stops a wall of ink from turning it into a loop.
  if (p.hopHold > 0) { p.hopHold -= dt; want = 0; }
  if (p.hopCool > 0) p.hopCool -= dt;
  p.vx = want * speed;
  const nx = p.x + p.vx * dt;
  let inkBlocked = false;
  if (collidesBoxTiles(state, nx, p.y)) {
    p.vx = 0;
  } else if (!inkBlocksSide(state, nx, p.y)) {
    p.x = nx;
  } else {
    p.vx = 0;
    inkBlocked = true;
  }
  // Stuck against pencil ink (not walls or paper, which still need the Eraser): hop up over it by itself.
  if (inkBlocked && p.onGround && !p.dead) {
    p.inkStuck = (p.inkStuck || 0) + dt;
    if (p.inkStuck >= STUCK_HOP_S && (p.hopCool || 0) <= 0) {
      // Step back off the ink's side first: pressed against it, the body's box touches the end of the
      // stroke and the rise would stop under its cap. The air carries the walker over.
      const back = p.x - p.facing * 0.15;
      if (!collidesBoxTiles(state, back, p.y) && !inkBlocksSide(state, back, p.y)) p.x = back;
      p.vy = -HOP_V; p.onGround = false; p.inkStuck = 0; p.hopHold = HOP_HOLD_S;
      p.hopTries = (p.hopTries || 0) + 1;
      state.events.push("hop");
      // The ink is too tall to clear: stop trying for a moment so the player can walk away. Walking
      // itself is never held, so the controls stay responsive the whole time.
      if (p.hopTries >= MAX_HOP_TRIES) { p.hopTries = 0; p.hopCool = HOP_GIVE_UP_S; }
    }
  } else if (!inkBlocked) {
    p.inkStuck = 0;
    if (p.onGround) p.hopTries = 0;
  }
  const vyIn = p.vy;
  if (!p.onGround) p.vy += GRAVITY * dt; else p.vy = 0;
  const ny = p.y + p.vy * dt;
  const ledgeRow = p.vy >= 0 ? oneWayRowFor(state, p.x, p.y, ny) : null;
  if (ledgeRow !== null) {
    p.y = ledgeRow + 0.01; p.vy = 0; p.onGround = true;
  } else if (!collidesBox(state, p.x, ny) || (p.vy > 0 && collidesBox(state, p.x, p.y) && !collidesBoxTiles(state, p.x, ny))) {
    // Falling out of ink the body is already overlapping: keep sinking, never hover.
    p.y = ny; p.onGround = false;
  } else {
    if (p.vy > 0) {
      let y = ny;
      while (y > 0 && collidesBox(state, p.x, y)) y -= 0.05;
      // Never land above the top of the grid: if no clear spot was found, stay where we are.
      if (y > 0) p.y = y;
      p.onGround = true;
    } else if (p.vy < 0) {
      p.y = (Math.floor(p.y - 0.89) + 1) + 0.89;
      p.onGround = false;
    }
    p.vy = 0;
  }
  if (!p.onGround) {
    if (solidAt(state, p.x, p.y + 0.05)) p.onGround = true;
  }
  if (!p.dead) {
    let surfaceY = null;
    const tRow = Math.floor(p.y);
    if (tRow >= 0 && tRow < state.height) {
      const ix = Math.floor(p.x);
      if (ix >= 0 && ix < state.width && (tileSolidAt(state, ix + 0.5, tRow + 0.5) || (state.grid[tRow][ix] === "u" && p.y - tRow <= 0.05 && vyIn >= 0))) {
        surfaceY = tRow;
      }
    }
    const iy = inkSurfaceY(state, p.x);
    // Ink above the top row is not a reachable floor; snapping to it left the eraser floating.
    if (iy !== null && iy >= 0) {
      const dist = distToStrokes(state, p.x, p.y);
      if (dist <= 1.5) {
        const cur = p.y - 0.01;
        if (iy - cur >= -0.35 && iy - cur <= 0.25) {
          if (surfaceY === null || iy < surfaceY) {
            surfaceY = iy;
          }
        }
      }
    }
    if (surfaceY !== null) {
      const targetY = surfaceY + 0.01;
      // Ink is a walkable floor, never an obstacle: never snap into a solid tile.
      if (!collidesBoxTiles(state, p.x, targetY)) {
        p.y = targetY;
        p.onGround = true;
        p.vy = 0;
      } else if (solidAt(state, p.x, p.y + 0.05)) {
        p.onGround = true;
        p.vy = 0;
      } else {
        p.onGround = false;
      }
    } else {
      p.onGround = false;
    }
  }
  // A bounce pad throws a body that lands on it, or simply walks onto it, straight up.
  p.padCool = Math.max(0, (p.padCool || 0) - dt);
  if (!p.dead && p.onGround && p.padCool <= 0) {
    const bRow = Math.floor(p.y + 0.05), bCol = Math.floor(p.x);
    if (bRow >= 0 && bRow < state.height && bCol >= 0 && bCol < state.width && state.grid[bRow][bCol] === "b" && Math.abs(p.y - bRow) <= 0.1) {
      p.vy = -10; p.onGround = false; p.padCool = 0.4;
      state.events.push("bounce");
    }
  }
  const _ur = Math.floor(p.y);
  if (_ur >= 0 && _ur < state.height) {
    const _ix = Math.floor(p.x);
    if (_ix >= 0 && _ix < state.width && tileSolidAt(state, _ix + 0.5, _ur + 0.5)) {
      if (p.y > _ur + 0.01) p.y = _ur + 0.01;
    }
  }
  if (p.y > state.height + 2) kill(state);
  const cells = [[Math.floor(p.x), Math.floor(p.y - 0.1)], [Math.floor(p.x), Math.floor(p.y - 0.9)]];
  for (const [ix, iy] of cells) {
    if (iy >= 0 && iy < state.height && ix >= 0 && ix < state.width) {
      if (state.grid[iy][ix] === "^" && distToStrokes(state, p.x, p.y) > 0.6) kill(state);
    }
  }
}

function densify(stroke, step) {
  const out = [];
  for (let i = 0; i < stroke.length; i++) {
    out.push(stroke[i]);
    if (i < stroke.length - 1) {
      const a = stroke[i], b = stroke[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.ceil(d / step);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
  }
  return out;
}

// Removes ink inside the circle. Returns the length of the pencil's own ink that was removed
// (level ink is removed too, but it is not counted). The pieces keep the stroke's `fixed` flag.
export function eraseInkCircle(state, cx, cy, r) {
  const r2 = r * r;
  const out = [];
  let removed = 0;
  for (const stroke of state.inkStrokes) {
    const dense = densify(stroke, 0.2);
    const pieces = [];
    let cur = [];
    for (const pt of dense) {
      if ((pt.x - cx) ** 2 + (pt.y - cy) ** 2 <= r2) {
        if (cur.length >= 2) pieces.push(cur);
        cur = [];
      } else {
        cur.push(pt);
      }
    }
    if (cur.length >= 2) pieces.push(cur);
    let kept = 0;
    for (const piece of pieces) {
      piece.fixed = !!stroke.fixed;
      out.push(piece);
      kept += polyLength(piece);
    }
    if (!stroke.fixed) removed += Math.max(0, polyLength(stroke) - kept);
  }
  state.inkStrokes = out;
  // The array was rebuilt, so the stroke being drawn no longer has a valid index.
  state.activeStrokeIndex = -1;
  return removed;
}

function polyLength(pts) {
  let n = 0;
  for (let i = 0; i < pts.length - 1; i++) n += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  return n;
}

export function erasePaperTiles(state, cx, cy, r) {
  const r2 = r * r;
  const ix0 = Math.floor(cx - r), ix1 = Math.ceil(cx + r);
  const iy0 = Math.floor(cy - r), iy1 = Math.ceil(cy + r);
  for (let iy = iy0; iy <= iy1; iy++) {
    for (let ix = ix0; ix <= ix1; ix++) {
      if (!inBounds(state, ix, iy)) continue;
      if ((ix + 0.5 - cx) ** 2 + (iy + 0.5 - cy) ** 2 > r2) continue;
      const code = state.grid[iy][ix];
      if (code === "p" || code === "i" || code === "f") state.grid[iy][ix] = ".";
    }
  }
}

export function handleFallingPlatforms(state, dt) {
  state.standingOnF.clear();
  for (const key of ["pencil", "eraser"]) {
    const p = state.players[key];
    if (p.dead) continue;
    const ix = Math.floor(p.x);
    const iy = Math.floor(p.y + 0.05);
    if (iy >= 0 && iy < state.height && ix >= 0 && ix < state.width) {
      if (state.grid[iy][ix] === "f") state.standingOnF.add(ix + "," + iy);
    }
  }
  const toErase = [];
  for (const key of Object.keys(state.fallTimers)) {
    if (!state.standingOnF.has(key)) { state.fallTimers[key] = 0.6; continue; }
    state.fallTimers[key] -= dt;
    if (state.fallTimers[key] <= 0) toErase.push(key);
  }
  for (const key of state.standingOnF) {
    if (!(key in state.fallTimers)) state.fallTimers[key] = 0.6;
  }
  for (const key of toErase) {
    const [x, y] = key.split(",").map(Number);
    if (inBounds(state, x, y) && state.grid[y][x] === "f") {
      state.grid[y][x] = ".";
      state.events.push("pop");
    }
    delete state.fallTimers[key];
  }
}

export function handleSwitches(state) {
  // A gate cell opens only when every switch wired to it is held. A gate wired to one plate behaves
  // as a simple lever; a gate wired to two plates is a twin stamp that both players must hold at
  // once, which is the co-operative move several levels are built on.
  const gateWiring = new Map();
  for (const sw of state.switches) {
    const p = state.players[sw.owner];
    // A switch may name several plate tiles (sw.plates); standing on any one of them counts.
    const plates = sw.plates && sw.plates.length ? sw.plates : [sw.plate];
    const standing = !p.dead && p.onGround && plates.some(([px, py]) => Math.floor(p.x) === px && Math.floor(p.y + 0.05) === py);
    const wasOpen = sw.open;
    sw.open = standing;
    if (standing && !wasOpen) state.events.push("plate");
    if (sw.open && !wasOpen) state.events.push("gate");
    for (const g of sw.gates) {
      const key = g[0] + "," + g[1];
      if (!gateWiring.has(key)) gateWiring.set(key, []);
      gateWiring.get(key).push(sw);
    }
  }
  // Re-seat every gate from the wiring: open when all of its switches are held.
  const open = state.openGates;
  for (const [key, switches] of gateWiring) {
    const wanted = switches.every((sw) => sw.open);
    // A gate never shuts on a body: check the whole body box, not just its centre, or a player
    // leaning out of the clip would be trapped inside it.
    const [gx, gy] = key.split(",").map(Number);
    const occupied = ["pencil", "eraser"].some((who) => {
      const pl = state.players[who];
      if (!pl || pl.dead) return false;
      return gx >= Math.floor(pl.x - 0.29) && gx <= Math.floor(pl.x + 0.29)
        && gy >= Math.floor(pl.y - 0.89) && gy <= Math.floor(pl.y - 0.15);
    });
    if (wanted || occupied) open.add(key); else open.delete(key);
  }
  // Gates with no switch are never open (validateLevel warns about them).
  for (const key of [...open]) {
    if (!gateWiring.has(key)) open.delete(key);
  }
}

function floorCell(state, x, y) {
  if (x < 0 || x >= state.width || y < 0 || y >= state.height) return false;
  const code = state.grid[y][x];
  if (!isSolidTile(state, code, x, y)) return false;
  if (code === "^") return false;
  if (y - 1 >= 0) {
    const c2 = state.grid[y - 1][x];
    if (isSolidTile(state, c2, x, y - 1)) return false;
  }
  return true;
}

export function computeSafeCells(state) {
  const w = state.width, h = state.height;
  const cells = new Set();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (floorCell(state, x, y)) cells.add(x + "," + y);
    }
  }
  const adj = new Map();
  for (const key of cells) {
    const [x, y] = key.split(",").map(Number);
    const nbrs = new Set();
    for (const dir of [-1, 1]) {
      const nix = x + dir;
      if (nix < 0 || nix >= w) continue;
      if (y - 1 >= 0 && isSolidTile(state, state.grid[y - 1][nix], nix, y - 1)) continue;
      let landY = null;
      if (cells.has(nix + "," + y)) {
        landY = y;
      } else {
        for (let ny = y + 1; ny < h; ny++) {
          if (ny - 1 >= 0 && ny - 1 < h && isSolidTile(state, state.grid[ny - 1][nix], nix, ny - 1)) break;
          if (cells.has(nix + "," + ny)) { landY = ny; break; }
        }
      }
      if (landY !== null) nbrs.add(nix + "," + landY);
    }
    adj.set(key, nbrs);
  }
  const goals = new Set();
  // Bounce pads launch players up into the floor cells above them, so those
  // cells count as reachable even though walking cannot reach them.
  for (let by = 0; by < h; by++) {
    for (let bx = 0; bx < w; bx++) {
      if (state.grid[by][bx] === "n" || state.grid[by][bx] === "m") {
        if (by + 1 < h) goals.add(bx + "," + (by + 1));
        continue;
      }
      if (state.grid[by][bx] !== "b") continue;
      goals.add(bx + "," + by);
      for (const k of cells) {
        const [fx, fy] = k.split(",").map(Number);
        if (fy < by && by - fy <= 3 && Math.abs(fx - bx) <= 4) goals.add(k);
      }
    }
  }
  for (const door of [state.level.pencilDoor, state.level.eraserDoor]) {
    const k = Math.floor(door[0]) + "," + door[1];
    if (cells.has(k)) goals.add(k);
  }
  for (const s of [state.level.pencilStart, state.level.eraserStart]) {
    const k = s[0] + "," + s[1];
    if (cells.has(k)) goals.add(k);
  }
  const radj = new Map();
  for (const key of cells) radj.set(key, new Set());
  for (const [from, nbrs] of adj) {
    for (const to of nbrs) {
      if (radj.has(to)) radj.get(to).add(from);
    }
  }
  const safe = new Set(goals);
  const queue = [...goals];
  while (queue.length) {
    const cur = queue.shift();
    for (const prev of (radj.get(cur) || [])) {
      if (!safe.has(prev)) { safe.add(prev); queue.push(prev); }
    }
  }
  return safe;
}
