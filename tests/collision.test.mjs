// Brief item 11: physics and collision, and stroke intake. Each test builds a small custom level,
// so the behaviour under test is isolated from the shipped layouts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, step, applyStrokeToState, STROKE_POINT_LIMIT, ERASER_DAB_COST } from "../game.js";

const NO_INPUT = { pencil: {}, eraser: {} };
const pt = (x, y) => ({ x, y });

function makeLevel(tiles, pencilStart, eraserStart, doorRow = tiles.length - 2) {
  return {
    id: 99, name: "test", par: 60,
    width: tiles[0].length, height: tiles.length, tiles,
    pencilStart, eraserStart,
    pencilDoor: [tiles[0].length - 2, doorRow],
    eraserDoor: [tiles[0].length - 3, doorRow],
    switches: [],
  };
}

// A room 10 wide with a floor on row 4 and the player standing on it.
const ROOM = ["##########", "#........#", "#........#", "#........#", "##########", "##########"];

function run(state, frames, dt, pencilInput = {}) {
  for (let i = 0; i < frames; i++) step(state, { pencil: pencilInput, eraser: {} }, dt);
  return state;
}

test("a player standing on a floor stays on it and is not killed", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [3, 4]));
  run(s, 120, 1 / 60);
  assert.equal(s.players.pencil.onGround, true);
  assert.ok(Math.abs(s.players.pencil.y - 4.01) < 0.02, `feet at ${s.players.pencil.y}`);
  assert.equal(s.players.pencil.dead, false);
});

test("walls stop walking at both fine and coarse frame steps", () => {
  const rows = ["##########", "#....#...#", "#....#...#", "#....#...#", "#....#...#", "##########", "##########"];
  for (const dt of [1 / 60, 1 / 10]) {
    const s = initState(makeLevel(rows, [2, 5], [1, 5], 5));
    run(s, 240, dt, { right: true });
    assert.ok(s.players.pencil.x < 4.71, `dt ${dt}: pencil at ${s.players.pencil.x} went through the wall`);
  }
});

test("a long fall at a coarse frame step cannot tunnel through a one-tile floor", () => {
  // Floor at row 8 is open in the middle, so the pencil drops past it. Row 12 is the real floor.
  const rows = ["##########", ...Array(7).fill("#........#"), "##########", ...Array(3).fill("#........#"), "##########"];
  const s = initState(makeLevel(rows, [2, 2], [1, 2], 12));
  s.grid[8] = s.grid[8].map((c, x) => (x >= 1 && x <= 8 ? "." : c));
  for (let i = 0; i < 300; i++) step(s, NO_INPUT, 0.1);
  assert.ok(s.players.pencil.y > 11.5 && s.players.pencil.y < 12.5,
    `pencil should land on the row-12 floor, found feet at ${s.players.pencil.y}`);
});

test("drawn ink is a wall at body height, so the pencil cannot walk through it", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  applyStrokeToState(s, 0, [{ x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 }]);
  run(s, 180, 1 / 60, { right: true });
  assert.ok(s.players.pencil.x < 2.9, `pencil passed the ink wall, now at ${s.players.pencil.x}`);
});

test("a gentle ramp of ink can be walked up and back down", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  applyStrokeToState(s, 0, [{ x: 3, y: 4 }, { x: 5, y: 3.2 }]);
  let peak = Infinity;
  for (let i = 0; i < 240; i++) {
    step(s, { pencil: { right: true }, eraser: {} }, 1 / 60);
    peak = Math.min(peak, s.players.pencil.y);
  }
  assert.ok(peak < 3.6, `pencil should climb the ramp, highest feet ${peak}`);
  assert.ok(s.players.pencil.x > 6.5, `pencil should cross the ramp, at ${s.players.pencil.x}`);
});

// Ink stops a walker for the first 0.3 s of pressing; after that it hops over by itself (tests/hop.test.mjs).
test("a steep ink ramp blocks walking until the walker hops", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  applyStrokeToState(s, 0, [{ x: 3, y: 4 }, { x: 3.6, y: 1.6 }]);
  run(s, 15, 1 / 60, { right: true });
  assert.ok(s.players.pencil.x < 3, `pencil should be stopped by the steep ramp, at ${s.players.pencil.x}`);
});

test("a flat bridge drawn at head height blocks the body until the walker hops", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  applyStrokeToState(s, 0, [{ x: 3, y: 3.3 }, { x: 4.5, y: 3.3 }]);
  run(s, 15, 1 / 60, { right: true });
  assert.ok(s.players.pencil.x < 2.9, `pencil should be stopped by the bridge, at ${s.players.pencil.x}`);
});

test("erasing the paper under a player drops them to the next surface", () => {
  const rows = ["##########", "#........#", "#........#", "#...p....#", "##########", "##########"];
  const s = initState(makeLevel(rows, [4, 3], [2, 2]));
  run(s, 30, 1 / 60);
  assert.ok(Math.abs(s.players.pencil.y - 3.01) < 0.02, "pencil should start on the paper");
  applyStrokeToState(s, 1, [{ x: 4.5, y: 3.5 }]);
  run(s, 60, 1 / 60);
  assert.ok(Math.abs(s.players.pencil.y - 4.01) < 0.02, `pencil should land on the floor, feet at ${s.players.pencil.y}`);
});

test("stroke points that are not numbers reject the whole stroke and change nothing", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  const before = JSON.stringify([s.inkStrokes, s.meters]);
  for (const bad of [
    [{ x: "abc", y: 3 }, { x: 3, y: 3 }],
    [{ x: 2.5, y: NaN }, { x: 3, y: 3 }],
    [{ x: 2.5 }, { x: 3, y: 3 }],
    [null, { x: 3, y: 3 }],
    [{ x: 2.5, y: 3 }, 7],
  ]) {
    const r = applyStrokeToState(s, 0, bad);
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.equal(r.reason, "bad_coord");
  }
  assert.equal(JSON.stringify([s.inkStrokes, s.meters]), before, "a rejected stroke must not be stored or paid for");
});

test("a point at x=0 is not replaced by 0 for a missing value", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  const r = applyStrokeToState(s, 0, [{ x: 0, y: 3 }, { x: 0.5, y: 3 }]);
  assert.equal(r.ok, true);
  assert.deepEqual(s.inkStrokes[0][0], { x: 0, y: 3 });
});

test("a pencil stroke cannot be drawn outside the level", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  applyStrokeToState(s, 0, [{ x: 0.5, y: 2 }, { x: 1.5, y: 2 }, { x: -0.7, y: 2 }]);
  const line = s.inkStrokes[0] || [];
  assert.ok(line.every((p) => p.x >= 0 && p.y >= 0), `ink stored outside the level: ${JSON.stringify(line)}`);
  assert.deepEqual(line, [{ x: 0.5, y: 2 }, { x: 1.5, y: 2 }], "the stroke stops at the level edge");
});

test("a stroke is cut at the first point beyond the drawing reach", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  // Pencil centre is at x=2.5; x=6 is 3.5 tiles away, so the stroke ends before it.
  applyStrokeToState(s, 0, [{ x: 3, y: 3 }, { x: 4, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }]);
  assert.deepEqual(s.inkStrokes[0], [{ x: 3, y: 3 }, { x: 4, y: 3 }]);
});

test("ink is paid for by line length and a single dot costs nothing", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  const before = s.meters.pencil;
  applyStrokeToState(s, 0, [{ x: 3, y: 3 }]);
  assert.equal(s.meters.pencil, before, "a dot is not a line");
  assert.equal(s.inkStrokes.length, 0);
  applyStrokeToState(s, 0, [{ x: 3, y: 3 }, { x: 3.5, y: 3 }]);
  assert.ok(Math.abs(s.meters.pencil - (before - 0.5)) < 1e-9, `ink ${s.meters.pencil}`);
});

test("a line longer than the remaining ink is cut where the ink runs out", () => {
  const s = initState(makeLevel(ROOM, [4, 4], [1, 4]));
  s.meters.pencil = 1;
  applyStrokeToState(s, 0, [{ x: 4.5, y: 3 }, { x: 5.2, y: 3 }, { x: 5.9, y: 3 }, { x: 6.5, y: 3 }]);
  // 1 ink pays for the first 0.7-tile segment (0.3 left); the next 0.7 segment is too long.
  const line = s.inkStrokes[0];
  assert.ok(line && line.length === 2, `expected 2 points, got ${line && line.length}`);
  assert.ok(Math.abs(s.meters.pencil - 0.3) < 1e-9, `ink left ${s.meters.pencil}`);
});

test("every rub costs dust, including a single dot", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [3, 4]));
  const before = s.meters.eraser;
  applyStrokeToState(s, 1, [{ x: 4, y: 3 }]);
  assert.ok(Math.abs(s.meters.eraser - (before - ERASER_DAB_COST)) < 1e-9,
    `dust ${s.meters.eraser}, expected ${before - ERASER_DAB_COST}`);
});

test("a rub with too little dust does nothing", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [3, 4]));
  s.meters.eraser = ERASER_DAB_COST / 2;
  const r = applyStrokeToState(s, 1, [{ x: 4, y: 3 }]);
  assert.equal(r.points, 0);
  assert.equal(s.meters.eraser, ERASER_DAB_COST / 2);
});

test("repeated dots run out of dust and then stop erasing", () => {
  const rows = ["##########", "#........#", "#........#", "#...pppp.#", "##########", "##########"];
  const s = initState(makeLevel(rows, [2, 4], [3, 4]));
  let rubbed = 0;
  for (let i = 0; i < 50; i++) {
    const r = applyStrokeToState(s, 1, [{ x: 4 + (i % 4) * 0.05, y: 3.5 }]);
    if (r.points > 0) rubbed++;
  }
  assert.ok(rubbed <= Math.floor(4 / ERASER_DAB_COST), `rubbed ${rubbed} times on ${4} dust`);
  assert.ok(s.meters.eraser >= 0);
});

test("a stroke longer than the point limit is rejected", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  const long = Array.from({ length: STROKE_POINT_LIMIT + 1 }, (_, i) => ({ x: 2 + (i % 5) * 0.01, y: 3 }));
  assert.equal(applyStrokeToState(s, 0, long).reason, "stroke_too_long");
  assert.equal(s.inkStrokes.length, 0);
});

test("an empty stroke is rejected", () => {
  const s = initState(makeLevel(ROOM, [2, 4], [1, 4]));
  assert.equal(applyStrokeToState(s, 0, []).reason, "empty_stroke");
  assert.equal(applyStrokeToState(s, 0, "x").reason, "empty_stroke");
});

// Playtest regression: ink drawn through, around or at the body must not trap the Pencil.
// Each case walks the Pencil right for two seconds and expects it to keep moving.
test("ink through, around or beside the body never traps the Pencil", () => {
  const ROOM12 = ["############", "#..........#", "#..........#", "#..........#", "#..........#", "#..........#", "############"];
  const cases = {
    "through body": [pt(3.5, 5.5), pt(5.5, 5.5)],
    "at feet": [pt(3.2, 5.9), pt(5.8, 5.9)],
    "above head": [pt(3.5, 4.8), pt(5.5, 4.8)],
    "ring": [pt(3.6, 5.3), pt(5.4, 5.3), pt(5.4, 6), pt(3.6, 6)],
  };
  for (const [name, stroke] of Object.entries(cases)) {
    const s = initState(makeLevel(ROOM12, [4, 6], [8, 6], 6));
    s.players.pencil.x = 4.5; s.players.pencil.y = 6; s.players.pencil.onGround = true;
    applyStrokeToState(s, 0, stroke);
    const x0 = s.players.pencil.x;
    run(s, 120, 1 / 60, { right: true });
    assert.ok(s.players.pencil.x - x0 > 1, `${name}: pencil moved only ${(s.players.pencil.x - x0).toFixed(2)}`);
  }
});
