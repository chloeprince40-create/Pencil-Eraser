// Structural validation for level definitions (levels.js). This checks the data, not whether a
// level can be won: tests/levels.test.mjs proves solvability with the winning plans.
//
// validateLevel(level) returns { ok, errors, warnings }. Errors make a level unplayable and should
// fail the build. Warnings point at likely mistakes that can still be played.

export const TILE_CODES = new Set(['#', '.', 'p', 'f', 'i', 'o', '=', 'g', '^', 'b', 'u', 'n', 'm', 't']);
// Codes that block movement when a player stands or walks into them.
export const SOLID_CODES = new Set(['#', 'p', 'f', 'i', 'o', '=', 'b']);
// A body may only start in open air: spikes, one-way ledges and portals would hurt or move it at once.
const START_BODY_OK = new Set(['.']);
// A door can sit behind paper the eraser clears, or in a portal exit the player comes out of.
const DOOR_BODY_OK = new Set(['.', 'p', 'n', 'm']);

const isInt = (v) => Number.isInteger(v);
const inBounds = (level, x, y) => isInt(x) && isInt(y) && x >= 0 && y >= 0 && x < level.width && y < level.height;

export function validateLevel(level) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);

  if (!level || typeof level !== 'object') return { ok: false, errors: ['level is not an object'], warnings };
  if (!isInt(level.id) || level.id < 1) err(`id must be a positive integer (got ${level.id})`);
  if (typeof level.name !== 'string' || !level.name.trim()) err('name must be a non-empty string');
  if (!(typeof level.par === 'number' && level.par > 0)) err(`par must be a positive number (got ${level.par})`);
  if (!isInt(level.width) || level.width < 3) err(`width must be an integer of at least 3 (got ${level.width})`);
  if (!isInt(level.height) || level.height < 3) err(`height must be an integer of at least 3 (got ${level.height})`);

  // Grid shape and tile codes.
  const rows = Array.isArray(level.tiles) ? level.tiles : [];
  if (rows.length !== level.height) err(`tiles has ${rows.length} rows, height is ${level.height}`);
  const counts = { n: 0, m: 0, t: 0 };
  rows.forEach((row, y) => {
    if (typeof row !== 'string') { err(`row ${y} is not a string`); return; }
    if (row.length !== level.width) err(`row ${y} has ${row.length} cells, width is ${level.width}`);
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (!TILE_CODES.has(c)) err(`unknown tile '${c}' at (${x},${y})`);
      if (c in counts) counts[c]++;
    }
  });
  const tileAt = (x, y) => (inBounds(level, x, y) && rows[y] ? rows[y][x] : '#');

  // The outer frame should be solid so players cannot leave the grid.
  rows.forEach((row, y) => {
    if (typeof row !== 'string') return;
    if (row[0] !== '#' && row[0] !== undefined) warn(`row ${y} has no wall on the left edge`);
    if (row[row.length - 1] !== '#') warn(`row ${y} has no wall on the right edge`);
  });

  // A feet line [x, y] is the top edge of cell (x, y). The body occupies cell (x, y-1), which must
  // be open air, and cell (x, y) must give support. Starts and doors use this same rule.
  const supportAt = (x, y) => SOLID_CODES.has(tileAt(x, y)) || tileAt(x, y) === 'u';
  const feetLineProblem = (x, y, bodyOk = START_BODY_OK) => {
    if (!bodyOk.has(tileAt(x, y - 1))) return `its body would be in '${tileAt(x, y - 1)}'`;
    if (!supportAt(x, y)) return `there is no floor under it ('${tileAt(x, y)}')`;
    return null;
  };
  const starts = {};
  for (const [who, key] of [['pencil', 'pencilStart'], ['eraser', 'eraserStart']]) {
    const s = level[key];
    if (!Array.isArray(s) || s.length !== 2) { err(`${key} must be [x, y]`); continue; }
    const [x, y] = s;
    if (!inBounds(level, x, y)) { err(`${key} ${JSON.stringify(s)} is outside the grid`); continue; }
    const problem = feetLineProblem(x, y);
    if (problem) err(`${key} ${JSON.stringify(s)}: ${problem}`);
    starts[who] = s;
  }
  if (starts.pencil && starts.eraser && starts.pencil[0] === starts.eraser[0] && starts.pencil[1] === starts.eraser[1]) {
    err('pencil and eraser start in the same cell');
  }

  const doors = {};
  for (const [who, key] of [['pencil', 'pencilDoor'], ['eraser', 'eraserDoor']]) {
    const d = level[key];
    if (!Array.isArray(d) || d.length !== 2) { err(`${key} must be [x, y]`); continue; }
    const [x, y] = d;
    if (!inBounds(level, x, y)) { err(`${key} ${JSON.stringify(d)} is outside the grid`); continue; }
    const problem = feetLineProblem(x, y, DOOR_BODY_OK);
    if (problem) err(`${key} ${JSON.stringify(d)}: ${problem}`);
    doors[who] = d;
  }
  // The simulation resets a player whose feet drop more than half a tile below its own door row
  // (game.js fellTooFar). So a door above its start row resets the player on the first frame.
  for (const who of ['pencil', 'eraser']) {
    if (!starts[who] || !doors[who]) continue;
    if (doors[who][1] < starts[who][1]) {
      err(`${who} door ${JSON.stringify(doors[who])} is above the ${who} start ${JSON.stringify(starts[who])}: the ${who} would be reset as soon as it moves`);
    }
  }
  if (Array.isArray(level.pencilDoor) && Array.isArray(level.eraserDoor)
      && level.pencilDoor[0] === level.eraserDoor[0] && level.pencilDoor[1] === level.eraserDoor[1]) {
    warn('both doors share one cell');
  }

  // Checkpoints (optional): each is a feet line like a start.
  if (level.checkpoints !== undefined) {
    if (!Array.isArray(level.checkpoints)) err('checkpoints must be an array of [x, y]');
    else level.checkpoints.forEach((c, i) => {
      if (!Array.isArray(c) || c.length !== 2 || !inBounds(level, c[0], c[1])) { err(`checkpoint ${i} ${JSON.stringify(c)} is not a point on the grid`); return; }
      const problem = feetLineProblem(c[0], c[1]);
      if (problem) err(`checkpoint ${i} ${JSON.stringify(c)}: ${problem}`);
    });
  }

  // Reachability. Walls are the only thing treated as permanent. Paper, ink, gates, plates, portals
  // and one-way ledges can all be opened or crossed in play, so a door is reachable when a player
  // can get there through non-wall cells. This cannot prove a drawing puzzle solvable (see
  // tests/levels.test.mjs for that), but it does catch a door that is walled off for good.
  const portals = [];
  for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
    if (tileAt(x, y) === 'n' || tileAt(x, y) === 'm') portals.push([x, y]);
  }
  const reach = (from) => {
    if (!from || !inBounds(level, from[0], from[1]) || tileAt(from[0], from[1] - 1) === '#') return null;
    const seen = new Set([from[0] + ',' + (from[1] - 1)]);
    const queue = [[from[0], from[1] - 1]];
    while (queue.length) {
      const [x, y] = queue.shift();
      const next = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      const c = tileAt(x, y);
      if (c === 'n' || c === 'm') {
        for (const [px, py] of portals) if (tileAt(px, py) !== c) next.push([px, py]);
      }
      for (const [nx, ny] of next) {
        if (!inBounds(level, nx, ny) || tileAt(nx, ny) === '#') continue;
        const k = nx + ',' + ny;
        if (seen.has(k)) continue;
        seen.add(k); queue.push([nx, ny]);
      }
    }
    return seen;
  };
  for (const who of ['pencil', 'eraser']) {
    if (!starts[who] || !doors[who]) continue;
    const area = reach(starts[who]);
    if (!area) continue;
    const dx = doors[who][0], dy = doors[who][1] - 1;
    if (!area.has(dx + ',' + dy)) err(`${who} door ${JSON.stringify(doors[who])} cannot be reached from the ${who} start, even with the paper and gates open`);
  }

  // §5: the stage's lost frame. Optional, but a frame that is written down has to be a cell a body
  // can actually stand in: open air with floor beneath it, reachable from the players' start.
  if (level.frame !== undefined) {
    if (!Array.isArray(level.frame) || level.frame.length !== 2) err('frame must be [x, y]');
    else {
      const [fx, fy] = level.frame;
      if (!Number.isFinite(fx) || !Number.isFinite(fy)) err(`frame ${JSON.stringify(level.frame)} is not a point`);
      else {
        const cx = Math.floor(fx), cy = Math.floor(fy);
        if (!inBounds(level, cx, cy)) err(`frame ${JSON.stringify(level.frame)} is outside the grid`);
        else {
          if (!START_BODY_OK.has(tileAt(cx, cy))) err(`frame ${JSON.stringify(level.frame)} would sit in '${tileAt(cx, cy)}'`);
          if (!supportAt(cx, cy + 1)) err(`frame ${JSON.stringify(level.frame)} has no floor under it ('${tileAt(cx, cy + 1)}')`);
          const area = starts.pencil ? reach(starts.pencil) : null;
          if (area && !area.has(cx + ',' + cy)) err(`frame ${JSON.stringify(level.frame)} cannot be reached from the pencil start`);
        }
      }
    }
  }

  // Portals come in pairs: one 'n' and one 'm' (more than one of each is allowed by the simulation,
  // but each 'n' links to the first 'm' it finds, so a level with several is hard to read).
  if (counts.n !== counts.m) err(`portals are unpaired: ${counts.n} 'n' and ${counts.m} 'm'`);
  if (counts.n > 1) warn(`${counts.n} 'n' portals; the simulation links each to the first 'm', which is confusing`);

  // Switches: each plate must be a plate tile, and each gate a gate tile.
  const switches = Array.isArray(level.switches) ? level.switches : [];
  const seenIds = new Set();
  for (const sw of switches) {
    if (seenIds.has(sw.id)) err(`switch id ${sw.id} is used twice`);
    seenIds.add(sw.id);
    if (sw.owner !== 'pencil' && sw.owner !== 'eraser') err(`switch ${sw.id} owner must be 'pencil' or 'eraser'`);
    if (!Array.isArray(sw.plate) || !inBounds(level, sw.plate[0], sw.plate[1])) { err(`switch ${sw.id} plate is outside the grid`); }
    else if (!['=', 'o'].includes(tileAt(sw.plate[0], sw.plate[1]))) err(`switch ${sw.id} plate at ${JSON.stringify(sw.plate)} is not a plate tile`);
    // Optional wider plate: every tile in `plates` must be a plate tile, and `plate` must be one of them.
    if (Array.isArray(sw.plates)) {
      for (const q of sw.plates) {
        if (!Array.isArray(q) || !inBounds(level, q[0], q[1])) err(`switch ${sw.id} plates ${JSON.stringify(q)} is outside the grid`);
        else if (!['=', 'o'].includes(tileAt(q[0], q[1]))) err(`switch ${sw.id} plates ${JSON.stringify(q)} is not a plate tile`);
      }
      if (!sw.plates.some((q) => Array.isArray(q) && Array.isArray(sw.plate) && q[0] === sw.plate[0] && q[1] === sw.plate[1])) err(`switch ${sw.id} plate must be one of its plates`);
    }
    if (!Array.isArray(sw.gates) || sw.gates.length === 0) err(`switch ${sw.id} has no gates`);
    for (const g of sw.gates || []) {
      if (!inBounds(level, g[0], g[1])) err(`switch ${sw.id} gate ${JSON.stringify(g)} is outside the grid`);
      else if (tileAt(g[0], g[1]) !== 'g') err(`switch ${sw.id} gate at ${JSON.stringify(g)} is not a gate tile`);
    }
  }
  // Every gate tile should be controlled by some switch, or it is a permanent wall.
  const controlled = new Set(switches.flatMap((sw) => (sw.gates || []).map((g) => g[0] + ',' + g[1])));
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) {
    if (row[x] === 'g' && !controlled.has(x + ',' + y)) warn(`gate at (${x},${y}) has no switch`);
  } });

  // Bounce pads need open air above them to launch into.
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) {
    if (row[x] === 'b' && tileAt(x, y - 1) !== '.' ) warn(`bounce pad at (${x},${y}) has no air above it`);
  } });

  return { ok: errors.length === 0, errors, warnings };
}

// Validates a whole table: unique ids, and sequential ids starting at 1 (save data keys on ids).
export function validateLevels(levels) {
  const report = { ok: true, levels: {}, errors: [], warnings: [] };
  const ids = new Set();
  levels.forEach((L, i) => {
    const r = validateLevel(L);
    report.levels[L && L.id] = r;
    if (!r.ok) report.ok = false;
    if (L && ids.has(L.id)) { report.errors.push(`duplicate level id ${L.id}`); report.ok = false; }
    if (L) ids.add(L.id);
    if (L && L.id !== i + 1) report.warnings.push(`level at position ${i + 1} has id ${L.id}`);
  });
  return report;
}
