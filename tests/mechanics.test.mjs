// Brief item 12: one test group per environmental mechanic, each on a small custom level.
// Feet lines: a body at (x, y) stands on the top edge of row y, so its body occupies row y-1.
// Every fixture must pass the level validator first, so a bad layout fails here, not in physics.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, step, applyStrokeToState, TG_HALF } from "../game.js";
import { validateLevel } from "../level-validator.js";
import { LEVELS } from "../levels.js";

const dt = 1 / 60;
function level(tiles, extra) {
  const lvl = {
    id: 96, name: "mechanic", par: 60,
    width: tiles[0].length, height: tiles.length, tiles,
    switches: [], ...extra,
  };
  const r = validateLevel(lvl);
  assert.deepEqual(r.errors, [], "fixture must be a valid level");
  return lvl;
}
function frames(s, n, pencil = {}, eraser = {}) {
  const events = [];
  for (let i = 0; i < n; i++) { step(s, { pencil, eraser }, dt); events.push(...s.events); }
  return events;
}

test("paper blocks the body until the eraser rubs it away", () => {
  const rows = ["##########", "#........#", "#....p...#", "##########"];
  const lvl = level(rows, { pencilStart: [1, 3], eraserStart: [7, 3], pencilDoor: [7, 3], eraserDoor: [8, 3] });
  const blocked = initState(lvl);
  frames(blocked, 180, { right: true });
  assert.ok(blocked.players.pencil.x < 4.8, `paper should stop the pencil, at ${blocked.players.pencil.x}`);

  const s = initState(lvl);
  applyStrokeToState(s, 1, [{ x: 5.5, y: 2.5 }]);
  assert.equal(s.grid[2][5], ".", "a rub on paper clears the cell");
  frames(s, 180, { right: true });
  assert.ok(s.players.pencil.x > 6.5, `pencil should pass the rubbed cell, at ${s.players.pencil.x}`);
});

test("a pit kills a fall with no ink, and an ink bridge at feet height holds the body", () => {
  const rows = ["##########", "#........#", "#........#", "####..####", "##########"];
  const lvl = level(rows, { pencilStart: [2, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3] });

  const fall = initState(lvl);
  assert.ok(frames(fall, 120, { right: true }).includes("fall"), "walking into the pit with no ink resets the players");

  // Ink is drawn in two strokes because each one must lie within reach of the pencil.
  const bridged = initState(lvl);
  applyStrokeToState(bridged, 0, [{ x: 3.5, y: 3 }, { x: 5.2, y: 3 }]);
  frames(bridged, 40, { right: true });
  assert.ok(bridged.players.pencil.x > 4.2, `pencil should reach the first span, at ${bridged.players.pencil.x}`);
  applyStrokeToState(bridged, 0, [{ x: 5.4, y: 3 }, { x: 7.4, y: 3 }]);
  const ev = frames(bridged, 120, { right: true });
  assert.ok(!ev.includes("fall"), "a bridge at feet height carries the pencil over the pit");
  assert.ok(bridged.players.pencil.x > 6.5, `pencil should cross, at ${bridged.players.pencil.x}`);
});

test("a pressure plate holds its gate open only while its owner stands on it", () => {
  const rows = ["##########", "#........#", "#...g....#", "#=########", "##########"];
  const lvl = level(rows, {
    pencilStart: [1, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3],
    switches: [{ id: 1, plate: [1, 3], owner: "pencil", gates: [[4, 2]] }],
  });
  const s = initState(lvl);
  const ev = frames(s, 5);
  assert.ok(ev.includes("plate") && ev.includes("gate"), "standing on the plate opens the gate");
  assert.ok(s.openGates.has("4,2"));

  frames(s, 90, { right: true });
  assert.ok(s.players.pencil.x > 1.5, "the pencil walked off the plate");
  assert.ok(!s.openGates.has("4,2"), "the gate closes when the plate is released");
});

test("a wide plate opens its gate when either of its tiles is stood on", () => {
  // Two plate tiles side by side in the floor; the switch names both in `plates`.
  const rows = ["##########", "#........#", "#...g....#", "##=====###", "##########"];
  const lvl = level(rows, {
    pencilStart: [1, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3],
    switches: [{ id: 1, plate: [2, 3], plates: [[2, 3], [3, 3]], owner: "pencil", gates: [[4, 2]] }],
  });
  const s = initState(lvl);
  s.players.pencil.x = 2.5; s.players.pencil.y = 3;
  const ev = frames(s, 5);
  assert.ok(ev.includes("plate") && s.openGates.has("4,2"), "standing on the first plate tile opens the gate");

  const s2 = initState(lvl);
  s2.players.pencil.x = 3.5; s2.players.pencil.y = 3;
  frames(s2, 5);
  assert.ok(s2.openGates.has("4,2"), "standing on the second plate tile also opens the gate");
});

test("a switch with a plate outside its plates list is rejected", () => {
  // Built without level(): this fixture is meant to be invalid, so it must not be asserted valid.
  const rows = ["##########", "#........#", "#...g....#", "##=====###", "##########"];
  const lvl = {
    id: 96, name: "mechanic", par: 60, width: 10, height: 5, tiles: rows,
    pencilStart: [1, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3],
    switches: [{ id: 1, plate: [4, 3], plates: [[2, 3]], owner: "pencil", gates: [[4, 2]] }],
  };
  const r = validateLevel(lvl);
  assert.ok(r.errors.some((e) => /plate must be one of its plates/.test(e)), JSON.stringify(r.errors));
});

test("every shipped switch sits on plate tiles and opens real gate cells", () => {
  for (const L of LEVELS) {
    for (const sw of L.switches) {
      const plates = sw.plates && sw.plates.length ? sw.plates : [sw.plate];
      for (const [x, y] of plates) {
        assert.ok(["=", "o"].includes(L.tiles[y][x]), `level ${L.id}: plate ${x},${y} is '${L.tiles[y][x]}'`);
      }
      assert.ok(sw.gates.length > 0, `level ${L.id}: switch ${sw.id} opens nothing`);
      for (const [x, y] of sw.gates) assert.equal(L.tiles[y][x], "g", `level ${L.id}: gate ${x},${y}`);
    }
  }
});

test("a timed gate shuts after TG_HALF seconds and crushes a body inside it", () => {
  const rows = ["##########", "#........#", "#...t....#", "##########"];
  const lvl = level(rows, { pencilStart: [2, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3] });
  const s = initState(lvl);
  s.players.pencil.x = 4.5; // standing in the timed gate's cell while it is open
  let died = false;
  for (let t = 0; t < TG_HALF + 0.2 && !died; t += dt) { step(s, { pencil: {}, eraser: {} }, dt); died = s.events.includes("death"); }
  assert.ok(died, "a body inside the gate when it shuts should die");
});

test("a bounce pad launches a body that lands on it", () => {
  const rows = ["##########", "#........#", "#........#", "#........#", "#....b...#", "##########"];
  const lvl = level(rows, { pencilStart: [1, 5], eraserStart: [8, 5], pencilDoor: [7, 5], eraserDoor: [8, 5] });
  const s = initState(lvl);
  s.players.pencil.x = 5.5; s.players.pencil.y = 2.5; s.players.pencil.onGround = false;
  let highest = Infinity;
  const ev = [];
  for (let i = 0; i < 120; i++) { step(s, { pencil: {}, eraser: {} }, dt); ev.push(...s.events); highest = Math.min(highest, s.players.pencil.y); }
  assert.ok(ev.includes("bounce"), "the pad should fire");
  assert.ok(highest < 2.5, `the body should be thrown back up, highest feet ${highest}`);
});

test("a one-way ledge is solid from above and can be passed from below", () => {
  const rows = ["##########", "#........#", "#........#", "#...uuu..#", "##########", "##########"];
  const lvl = level(rows, { pencilStart: [1, 4], eraserStart: [8, 4], pencilDoor: [7, 4], eraserDoor: [8, 4] });
  const above = initState(lvl);
  above.players.pencil.x = 4.5; above.players.pencil.y = 2.4; above.players.pencil.onGround = false;
  frames(above, 90);
  assert.ok(Math.abs(above.players.pencil.y - 3.01) < 0.05, `landed on the ledge top, feet ${above.players.pencil.y}`);

  const below = initState(lvl);
  frames(below, 120, { right: true });
  assert.ok(below.players.pencil.x > 6.5, `walked under the ledge, at ${below.players.pencil.x}`);
});

test("a crumbling floor turns to air after the pencil has stood on it for a while", () => {
  const rows = ["##########", "#........#", "#........#", "###f######", "##########"];
  const s = initState(level(rows, { pencilStart: [3, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3] }));
  frames(s, 20);
  assert.equal(s.grid[3][3], "f", "still solid right after the pencil lands");
  frames(s, 60);
  assert.equal(s.grid[3][3], ".", "the crumbling floor gave way");
});

test("a portal sends the body out at its partner once, and does not bounce it back", () => {
  const rows = ["##########", "#........#", "#n......m#", "##########"];
  const s = initState(level(rows, { pencilStart: [4, 3], eraserStart: [6, 3], pencilDoor: [7, 3], eraserDoor: [6, 3] }));
  const ev = frames(s, 60, { left: true });
  assert.equal(ev.filter((e) => e === "portal").length, 1, "one portal event");
  assert.ok(s.players.pencil.x > 7, `the pencil came out at the partner, at ${s.players.pencil.x}`);
  frames(s, 120);
  assert.ok(s.players.pencil.x > 7, "the pencil stays put instead of looping back");
});

// Completion, scoring and respawn.
import { starsFor } from "../game.js";

test("a level is won only when both players stand in their doors", () => {
  const rows = ["##########", "#........#", "#........#", "##########"];
  const lvl = level(rows, { pencilStart: [2, 3], eraserStart: [7, 3], pencilDoor: [3, 3], eraserDoor: [8, 3] });
  const one = initState(lvl);
  one.players.pencil.x = 3.5; one.players.pencil.y = 3.01;
  frames(one, 60);
  assert.equal(one.won, false, "the pencil alone does not win");

  const both = initState(lvl);
  both.players.pencil.x = 3.5; both.players.pencil.y = 3.01;
  both.players.eraser.x = 8.5; both.players.eraser.y = 3.01;
  const ev = frames(both, 30);
  assert.equal(both.won, true, "both players in their doors wins after a short hold");
  assert.ok(ev.includes("clear"));
});

test("three-star scoring: under par is 3 stars, under par plus 30 is 2, otherwise 1", () => {
  const L = { par: 80 };
  assert.equal(starsFor(L, 79.9), 3);
  assert.equal(starsFor(L, 80), 2);
  assert.equal(starsFor(L, 109.9), 2);
  assert.equal(starsFor(L, 110), 1);
});

test("a fall resets the players to their starts but keeps the ink on the board", () => {
  const rows = ["##########", "#........#", "#........#", "####..####", "##########"];
  const lvl = level(rows, { pencilStart: [2, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3] });
  const s = initState(lvl);
  // Ink just left of the pencil (ink inside a body zone is refused, so it is not drawn on the pencil).
  applyStrokeToState(s, 0, [{ x: 1.2, y: 2.5 }, { x: 1.8, y: 2.5 }]);
  let fell = false;
  for (let i = 0; i < 600 && !fell; i++) {
    step(s, { pencil: { right: true }, eraser: {} }, dt);
    fell = s.events.includes("fall");
  }
  assert.ok(fell, "walking into the gap is a fall");
  assert.equal(s.players.pencil.x, 2.5, "the pencil is back at its start");
  assert.equal(s.players.pencil.y, 3, "the pencil is back on its start row");
  assert.equal(s.inkStrokes.length, 1, "the ink drawn before the fall is still there");
});

test("a death restarts the level after a short pause, clearing the board", () => {
  const rows = ["##########", "#........#", "#..^^^...#", "##########"];
  const lvl = level(rows, { pencilStart: [2, 3], eraserStart: [8, 3], pencilDoor: [7, 3], eraserDoor: [8, 3] });
  const s = initState(lvl);
  // Ink well behind the spikes, so it cannot protect the pencil there (ink within 0.6 does).
  applyStrokeToState(s, 0, [{ x: 1.2, y: 2.5 }, { x: 1.8, y: 2.5 }]);
  let died = false;
  for (let i = 0; i < 300 && !died; i++) { step(s, { pencil: { right: true }, eraser: {} }, dt); died = s.events.includes("death"); }
  assert.ok(died, "walking onto the spikes kills");
  frames(s, 40);
  assert.equal(s.dead, false, "the level restarts after the death pause");
  assert.equal(s.inkStrokes.length, 0, "a restart clears the drawings");
});

// Playtest point 2: one stroke cannot lay a straight line of normal length. The cap is MAX_STROKE_INK tiles.
import { MAX_STROKE_INK } from "../game.js";
test("one stroke is cut at MAX_STROKE_INK tiles of line", () => {
  const lvl = level(["################", "#..............#", "#..............#", "################"], { ink: 6, pencilStart: [2, 3], eraserStart: [1, 3], pencilDoor: [13, 3], eraserDoor: [12, 3] });
  const s = initState(lvl);
  const pts = [];
  for (let x = 2.0; x <= 6.01; x += 0.2) pts.push({ x, y: 3 });   // a flat 4-tile line, within reach
  const r = applyStrokeToState(s, 0, pts);
  assert.equal(r.ok, true);
  let kept = 0;
  for (const l of s.inkStrokes) for (let i = 1; i < l.length; i++) kept += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y);
  assert.ok(kept <= MAX_STROKE_INK + 1e-6, "no stroke longer than MAX_STROKE_INK");
  assert.ok(kept > MAX_STROKE_INK - 0.25, "the stroke is kept up to the cap");
  assert.ok(Math.abs(s.meters.pencil - (6 - kept)) < 1e-6, "ink is charged for the kept line only");
});

test("a rub that starts below the floor counts once it enters the level", () => {
  const lvl = level(["################", "#..............#", "#..............#", "################"], { ink: 6, pencilStart: [2, 3], eraserStart: [1, 3], pencilDoor: [13, 3], eraserDoor: [12, 3] });
  const s = initState(lvl);
  // Starts in the paper under the floor (y > 4), then drags up into the level.
  const pts = [{ x: 1.5, y: 4.6 }, { x: 1.5, y: 4.3 }, { x: 1.5, y: 3.9 }, { x: 1.5, y: 3.6 }, { x: 1.5, y: 3.3 }];
  const r = applyStrokeToState(s, 1, pts);
  assert.equal(r.ok, true);
  assert.equal(r.points, 3, "the three points inside the level are used; the two below the floor are skipped");
  assert.ok(r.dust > 0, "dust is spent");
});

test("a stroke that leaves the level after starting ends there", () => {
  const lvl = level(["################", "#..............#", "#..............#", "################"], { ink: 6, pencilStart: [2, 3], eraserStart: [1, 3], pencilDoor: [13, 3], eraserDoor: [12, 3] });
  const s = initState(lvl);
  const pts = [{ x: 1.5, y: 3.3 }, { x: 1.5, y: 3.6 }, { x: 1.5, y: 4.5 }, { x: 1.5, y: 3.9 }];
  const r = applyStrokeToState(s, 1, pts);
  assert.equal(r.ok, true);
  assert.equal(r.points, 2, "points after the stroke leaves the level are not used");
});
