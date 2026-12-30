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

// A wall of ink that is too tall to clear used to turn the stuck hop into an endless loop, and every
// hop held walking for HOP_HOLD_S. From the player's seat the controls simply stopped answering.
test("ink too tall to clear stops the hop instead of eating the input", () => {
  const s = initState(fixture(["##########", "#........#", "#........#", "#........#", "#........#", "##########"]));
  // A stroke taller than the hop apex (HOP_V^2 / 2g is under two tiles).
  applyStrokeToState(s, 0, [{ x: 5, y: 4.9 }, { x: 5, y: 2.4 }]);
  const pushes = frames(s, 180, { right: true });
  const hops = pushes.filter((e) => e === "hop").length;
  assert.ok(hops >= 2, `the walker tries the hop (${hops})`);
  assert.ok(s.players.pencil.x < 5, "and never gets through the ink");

  // After giving up, the pads work: the walker backs away from the wall.
  const before = s.players.pencil.x;
  frames(s, 45, { left: true });
  assert.ok(s.players.pencil.x < before - 0.5, `input still works after the give-up: ${before} -> ${s.players.pencil.x}`);
});

test("the give-up pauses the hop instead of cancelling it forever", () => {
  const s = initState(fixture(["##########", "#........#", "#........#", "#........#", "#........#", "##########"]));
  applyStrokeToState(s, 0, [{ x: 5, y: 4.9 }, { x: 5, y: 2.4 }]);
  frames(s, 120, { right: true });           // two tries, then the cooldown
  const quiet = frames(s, 30, { right: true });
  assert.equal(quiet.filter((e) => e === "hop").length, 0, "no hopping during the cooldown");
  const later = frames(s, 120, { right: true });
  assert.ok(later.includes("hop"), "the walker tries again once the cooldown ends");
});
