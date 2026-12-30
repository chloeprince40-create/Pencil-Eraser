// A walker stuck against pencil ink hops over it by itself. Walls and paper do not trigger the hop:
// those still need the Eraser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, step, applyStrokeToState } from "../game.js";
import { validateLevel } from "../level-validator.js";

const dt = 1 / 60;
function frames(s, n, pencil = {}, eraser = {}) {
  const events = [];
  for (let i = 0; i < n; i++) {
    step(s, { pencil, eraser }, dt);
    events.push(...s.events);
    s.events = [];
  }
  return events;
}
function fixture(rows) {
  const lvl = {
    id: 95, name: "hop", par: 60, width: rows[0].length, height: rows.length, tiles: rows,
    pencilStart: [3, 5], eraserStart: [8, 5], pencilDoor: [7, 5], eraserDoor: [8, 5], switches: [], ink: 4,
  };
  const r = validateLevel(lvl);
  assert.deepEqual(r.errors, [], "fixture must be a valid level");
  return lvl;
}

test("a walker stuck against pencil ink hops over it by itself", () => {
  // Six rows, so there is room above the floor for a hop (real levels have nine).
  const s = initState(fixture(["##########", "#........#", "#........#", "#........#", "#........#", "##########"]));
  // A short vertical stroke standing on the floor at x = 5.
  applyStrokeToState(s, 0, [{ x: 5, y: 4.9 }, { x: 5, y: 4.2 }]);
  const early = frames(s, 15, { right: true });
  assert.ok(!early.includes("hop"), "no hop before the walker has pressed for STUCK_HOP_S");
  assert.ok(s.players.pencil.x < 5, "still blocked at first");
  const later = frames(s, 90, { right: true });
  assert.ok(later.includes("hop"), "the walker hops by itself");
  assert.ok(s.players.pencil.x > 5.5, `the walker got past the ink: x=${s.players.pencil.x}`);
});

test("a paper wall does not make the walker hop", () => {
  const s = initState(fixture(["##########", "#........#", "#........#", "#........#", "#....p...#", "##########"]));
  const events = frames(s, 180, { right: true });
  assert.ok(!events.includes("hop"), "walls still need the Eraser");
  assert.ok(s.players.pencil.x < 5, "the walker stays behind the paper wall");
});
