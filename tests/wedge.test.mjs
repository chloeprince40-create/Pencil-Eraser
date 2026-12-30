// Brief item 4: a Pencil must never be wedged between its own line and a wall. A line 0.5 tile
// from a body that is pressed against a wall left it stuck; such a line is now refused, and a
// line with room to walk is still accepted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, step, applyStrokeToState } from "../game.js";

const DT = 1 / 60;
const pt = (x, y) => ({ x, y });
const level = (tiles, pencilStart = [1, 3]) => ({
  id: 98, name: "wedge", par: 60, width: tiles[0].length, height: tiles.length, tiles,
  pencilStart, eraserStart: [6, pencilStart[1]], pencilDoor: [6, pencilStart[1]], eraserDoor: [7, pencilStart[1]], switches: [],
});
// A 6-wide room, the pencil walks left and comes to rest against the wall at x = 1.
const WALL_ROOM = ["########", "#......#", "#......#", "########"];

function pressedAgainstWall() {
  const s = initState(level(WALL_ROOM));
  for (let i = 0; i < 240; i++) step(s, { pencil: { left: true }, eraser: {} }, DT);
  return s;
}
function walk(s, dir, seconds) {
  const x0 = s.players.pencil.x;
  for (let i = 0; i < seconds * 60; i++) step(s, { pencil: { [dir]: true }, eraser: {} }, DT);
  return Math.abs(s.players.pencil.x - x0);
}

test("a line 0.5 tile away from a body pressed against a wall is refused", () => {
  const s = pressedAgainstWall();
  const x = s.players.pencil.x;
  const r = applyStrokeToState(s, 0, [pt(x + 0.5, 2.8), pt(x + 0.5, 1.5)]);
  assert.equal(r.points, 0, "the line should not be laid");
  assert.equal(s.inkStrokes.length, 0);
});

test("a line 0.9 tile away is laid, and the pencil can still walk both ways", () => {
  const s = pressedAgainstWall();
  const x = s.players.pencil.x;
  const r = applyStrokeToState(s, 0, [pt(x + 0.9, 2.8), pt(x + 0.9, 1.5)]);
  assert.ok(r.points > 0, "the line should be laid");
  assert.ok(walk(s, "right", 2) >= 0.3, "the pencil must be able to walk away from the wall");
  assert.ok(walk(s, "left", 2) >= 0.3, "and walk back");
});

test("a line 0.5 tile away in an open room, with room on the far side, is still laid", () => {
  const room = ["##########", "#........#", "#........#", "##########"];
  const s = initState(level(room, [3, 3]));
  for (let i = 0; i < 60; i++) step(s, { pencil: {}, eraser: {} }, DT);
  const x = s.players.pencil.x;
  const r = applyStrokeToState(s, 0, [pt(x + 0.5, 2.8), pt(x + 0.5, 1.5)]);
  assert.ok(r.points > 0, "a line with room to walk must not be refused");
});

test("the wedge rule does not stop a line that starts at floor level", () => {
  const s = pressedAgainstWall();
  const x = s.players.pencil.x;
  const r = applyStrokeToState(s, 0, [pt(x + 0.5, 3), pt(x + 1.0, 3)]);
  assert.ok(r.points > 0, "ink on the floor beside the feet is how a body walks up a ramp");
});
