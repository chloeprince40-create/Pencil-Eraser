export const DEFAULT_W = 32;
// Timed gates ('t') are open for TG_HALF seconds, then shut for TG_HALF seconds, and so on.
export const TG_HALF = 2.0;
export const DEFAULT_H = 18;

export function cloneLevel(level) {
  return { ...level, tiles: level.tiles.map((r) => (r.split ? r.split("") : r.slice())) };
}

function tileCode(state, x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || ix >= state.width || iy < 0) return "#";
  if (iy >= state.height) return ".";
  return state.grid[iy][ix];
}

function isSolidTile(state, code, x, y) {
  if (code === "#" || code === "p" || code === "f" || code === "i" || code === "o" || code === "=" || code === "b") return true;
  if (code === "g") {
    const key = x + "," + y;
    return !state.openGates.has(key);
  }
  if (code === "t") return !state.tgOpen;
  return false;
}

function tileSolidAt(state, x, y) {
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

function inkSlope(state, x) {
  let best = null, bestDist = Infinity;
  for (const stroke of state.inkStrokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      const a = stroke[i], b = stroke[i + 1];
      const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
      if (x < minX - 0.3 || x > maxX + 0.3) continue;
      const dx = b.x - a.x;
      if (Math.abs(dx) < 1e-6) return Infinity;
      const slope = Math.abs((b.y - a.y) / dx);
      const t = Math.max(0, Math.min(1, (x - a.x) / dx));
      const px = a.x + (b.x - a.x) * t;
      const d = Math.abs(px - x);
      if (d < bestDist) { bestDist = d; best = slope; }
    }
  }
  return best === null ? 0 : best;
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

function kill(state) {
  if (state.dead || state.won) return;
  state.dead = true; state.deathTimer = 0.5; state.events.push("death");
}

// A timed gate that shuts on a player crushes them.
function crushedInGate(state, p) {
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

function handlePortals(state) {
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

function movePlayer(state, p, input, dt) {
  const speed = 3;
  let want = 0;
  if (input.left) want -= 1;
  if (input.right) want += 1;
  if (want !== 0) p.facing = want > 0 ? 1 : -1;
  p.vx = want * speed;
  const nx = p.x + p.vx * dt;
  if (!collidesBoxTiles(state, nx, p.y)) {
    p.x = nx;
  } else {
    p.vx = 0;
  }
  const vyIn = p.vy;
  if (!p.onGround) p.vy += 22 * dt; else p.vy = 0;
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
        if (Math.abs(iy - cur) <= 2.0) {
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
  // Landing this step (falling speed was positive, now stopped) on a pad's top edge.
  if (!p.dead && vyIn > 0 && p.vy === 0) {
    const bRow = Math.floor(p.y + 0.05), bCol = Math.floor(p.x);
    if (bRow >= 0 && bRow < state.height && bCol >= 0 && bCol < state.width && state.grid[bRow][bCol] === "b" && Math.abs(p.y - bRow) <= 0.1) {
      p.vy = -10; p.onGround = false;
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

export function eraseInkCircle(state, cx, cy, r) {
  const r2 = r * r;
  const out = [];
  for (const stroke of state.inkStrokes) {
    const dense = densify(stroke, 0.2);
    let cur = [];
    for (const pt of dense) {
      if ((pt.x - cx) ** 2 + (pt.y - cy) ** 2 <= r2) {
        if (cur.length >= 2) out.push(cur);
        cur = [];
      } else {
        cur.push(pt);
      }
    }
    if (cur.length >= 2) out.push(cur);
  }
  state.inkStrokes = out;
  // The array was rebuilt, so the stroke being drawn no longer has a valid index.
  // handleDrawing starts a fresh stroke from here on.
  state.activeStrokeIndex = -1;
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

function handleDrawing(state, input, dt) {
  const p = state.players.pencil;
  const stroke = Array.isArray(input && input.drawStroke) ? input.drawStroke : [];
  const isDrawing = !!(input && input.draw);
  if (typeof console !== 'undefined' && stroke.length > 0) {
  }
  // Start a new stroke when drawing begins
  if (isDrawing && !state.drawHeld) {
    state.drawHeld = true;
    state.drawAnchorX = null;
    state.drawAnchorY = null;
    state.drawPointCount = 0;
    state.inkEmptyNotified = false;
    state.inkStrokes.push([]);
    state.activeStrokeIndex = state.inkStrokes.length - 1;
  }
  // Process any new committed points (whether or not still drawing)
  if (state.drawHeld && stroke.length > state.drawPointCount) {
    if (state.activeStrokeIndex < 0 || !state.inkStrokes[state.activeStrokeIndex]) {
      state.inkStrokes.push([]);
      state.activeStrokeIndex = state.inkStrokes.length - 1;
    }
    const active = state.inkStrokes[state.activeStrokeIndex];
    for (let i = state.drawPointCount; i < stroke.length; i++) {
      const raw = { x: (stroke[i].x || 0), y: (stroke[i].y || 0) };
      let world = raw;
      const dd = Math.hypot(raw.x - p.x, raw.y - p.y);
      if (dd > 3.0) { world = { x: p.x + (raw.x - p.x) / dd * 3.0, y: p.y + (raw.y - p.y) / dd * 3.0 }; }
      if (active.length === 0) {
        const d = Math.hypot(world.x - p.x, world.y - p.y);
        // Ink charges only the drawn line length, not the distance from the
        // character to the first point (reach is free).
        if (d <= 3.0) {
          active.push(world);
          state.drawPointCount++;
          state.events.push("draw");
        } else {
          state.drawPointCount = stroke.length;
          break;
        }
      } else {
        const prev = active[active.length - 1];
        const segLen = Math.max(0.01, Math.hypot(world.x - prev.x, world.y - prev.y));
        if (segLen < 0.001) { state.drawPointCount++; continue; }
        if (state.meters.pencil >= segLen) {
          active.push(world);
          state.meters.pencil = Math.max(0, state.meters.pencil - segLen);
          state.events.push("draw");
          state.drawPointCount++;
        } else {
          if (!state.inkEmptyNotified) { state.inkEmptyNotified = true; state.events.push("empty_ink"); }
          state.drawPointCount = stroke.length;
          break;
        }
      }
    }
  }
  // Finalize when drawing stops
  if (!isDrawing) {
    if (state.drawHeld) {
      state.drawHeld = false;
      state.activeStrokeIndex = -1;
      state.drawPointCount = 0;
      state.drawAnchorX = null;
      state.drawAnchorY = null;
    }
    // Ink does not regenerate: the cost of a stroke is permanent and visible.
    // (regen removed so the tv pill and phone agree on the post-stroke value)
  }
}

function handleRubbing(state, input, dt) {
  const p = state.players.eraser;
  if (input && input.rub) {
    if (!state.rubHeld) {
      state.rubHeld = true;
      state.rubAnchorX = null;
      state.rubAnchorY = null;
      state.rubPointCount = 0;
      state.dustEmptyNotified = false;
    }
    const stroke = Array.isArray(input.rubStroke) ? input.rubStroke : [];
    if (stroke.length > state.rubPointCount) {
      if (state.rubPointCount === 0 && stroke.length > 0) {
        const first = stroke[0];
        const d = Math.hypot((first.x||0) - p.x, (first.y||0) - p.y);
        if (d > 3.0) {
          state.rubPointCount = stroke.length;
        }
      }
      if (state.rubPointCount < stroke.length) {
        for (let i = state.rubPointCount; i < stroke.length; i++) {
          const world = { x: (stroke[i].x || 0), y: (stroke[i].y || 0) };
          const reach = Math.hypot(world.x - p.x, world.y - p.y);
          if (reach > 3.0) { state.rubPointCount = stroke.length; break; }
          const prev = i > 0 ? { x: (stroke[i - 1].x || 0), y: (stroke[i - 1].y || 0) } : null;
          const segLen = prev ? Math.max(0.01, Math.hypot(world.x - prev.x, world.y - prev.y)) : 0;
          if (segLen > 0 && state.meters.eraser < segLen && state.meters.eraser < 1) {
            if (!state.dustEmptyNotified) { state.dustEmptyNotified = true; state.events.push("empty_dust"); }
            state.rubPointCount = stroke.length;
            break;
          }
          eraseInkCircle(state, world.x, world.y, 1.5);
          erasePaperTiles(state, world.x, world.y, 1.5);
          if (segLen > 0) state.meters.eraser = Math.max(0, state.meters.eraser - Math.min(segLen, state.meters.eraser));
          state.events.push("rub");
          state.rubPointCount++;
        }
      }
    }
  } else {
    if (state.rubHeld) {
      state.rubHeld = false;
      state.rubAnchorX = null;
      state.rubAnchorY = null;
      state.rubPointCount = 0;
    }
    // Dust does not regenerate: the cost of a rub is permanent and visible.
    // (regen removed so the tv pill and phone agree on the post-rub value)
  }
}

function handleFallingPlatforms(state, dt) {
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

function handleSwitches(state) {
  for (const sw of state.switches) {
    const p = state.players[sw.owner];
    const [px, py] = sw.plate;
    const standing = !p.dead && Math.floor(p.x) === px && Math.floor(p.y + 0.05) === py && p.onGround;
    const wasOpen = sw.open;
    sw.open = standing;
    if (standing && !wasOpen) state.events.push("plate");
    if (sw.open && !wasOpen) {
      state.events.push("gate");
      for (const g of sw.gates) state.openGates.add(g[0] + "," + g[1]);
    }
    if (!sw.open && wasOpen) {
      let canClose = true;
      for (const g of sw.gates) {
        for (const key of ["pencil", "eraser"]) {
          const pl = state.players[key];
          if (Math.floor(pl.x) === g[0] && Math.floor(pl.y) === g[1]) canClose = false;
        }
      }
      if (canClose) {
        for (const g of sw.gates) state.openGates.delete(g[0] + "," + g[1]);
      } else {
        sw.open = true;
      }
    }
  }
}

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

function computeSafeCells(state) {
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
  handleDrawing(state, pIn, dt);
  handleRubbing(state, eIn, dt);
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
