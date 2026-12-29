import { test } from "node:test";
import assert from "node:assert/strict";
import { validateLevel, validateLevels } from "../level-validator.js";
import { LEVELS } from "../levels.js";

// Two bodies stand on the floor in row 3, so their feet line is y=3 and their bodies are in row 2.
const base = () => ({
  id: 99, name: "Test", par: 60, width: 5, height: 4,
  tiles: ["#####", "#...#", "#...#", "#####"],
  pencilStart: [1, 3], eraserStart: [3, 3], pencilDoor: [2, 3], eraserDoor: [3, 3], switches: [],
});

test("every shipped level passes validation", () => {
  const r = validateLevels(LEVELS);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  for (const [id, v] of Object.entries(r.levels)) assert.deepEqual(v.warnings, [], `level ${id} warnings`);
});

test("a minimal valid level passes", () => {
  const L = base();
  L.pencilDoor = [2, 3]; L.eraserDoor = [1, 3];
  assert.deepEqual(validateLevel(L).errors, []);
});

test("row count and width mismatches are errors", () => {
  const L = base(); L.tiles = L.tiles.slice(0, 3); L.tiles[1] = "#...##";
  const r = validateLevel(L);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /rows/.test(e)));
  assert.ok(r.errors.some((e) => /row 1 has 6 cells/.test(e)));
});

test("unknown tile codes are errors", () => {
  const L = base(); L.tiles[1] = "#.?.#";
  assert.ok(validateLevel(L).errors.some((e) => /unknown tile '\?'/.test(e)));
});

test("starts and doors outside the grid are errors", () => {
  const L = base(); L.pencilStart = [9, 9]; L.eraserDoor = [-1, 2];
  const r = validateLevel(L);
  assert.ok(r.errors.some((e) => /pencilStart/.test(e)));
  assert.ok(r.errors.some((e) => /eraserDoor/.test(e)));
});

test("unpaired portals are errors", () => {
  const L = base(); L.tiles[1] = "#n..#";
  assert.ok(validateLevel(L).errors.some((e) => /unpaired/.test(e)));
});

test("a switch must point at a plate tile and its gates at gate tiles", () => {
  const L = base();
  L.tiles[2] = "#.g.#";
  L.switches = [{ id: 1, plate: [1, 2], owner: "pencil", gates: [[2, 2]] }];
  const r = validateLevel(L);
  assert.ok(r.errors.some((e) => /plate at \[1,2\] is not a plate tile/.test(e)), JSON.stringify(r.errors));
});

test("a switch owner must be a player", () => {
  const L = base(); L.tiles[2] = "#=g.#";
  L.switches = [{ id: 1, plate: [1, 2], owner: "crayon", gates: [[2, 2]] }];
  assert.ok(validateLevel(L).errors.some((e) => /owner/.test(e)));
});

test("a gate with no switch is a warning, not an error", () => {
  const L = base(); L.tiles[1] = "#.g.#";
  const r = validateLevel(L);
  assert.equal(r.ok, true);
  assert.ok(r.warnings.some((w) => /no switch/.test(w)));
});

test("duplicate level ids are errors at table level", () => {
  const a = base(); const b = base(); b.id = 99;
  const r = validateLevels([a, b]);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /duplicate level id 99/.test(e)));
});

// Brief item 12: starts, doors, checkpoints and reachability.
test("a start with no floor under its feet is an error", () => {
  const L = base(); L.pencilStart = [1, 2];
  assert.ok(validateLevel(L).errors.some((e) => /pencilStart.*no floor/.test(e)));
});

test("a start whose body is inside a wall is an error", () => {
  const L = base(); L.tiles[2] = "##..#"; // pencil body cell (1,2) is now a wall
  assert.ok(validateLevel(L).errors.some((e) => /pencilStart.*body would be in '#'/.test(e)));
});

test("a start inside spikes, a one-way ledge or a portal is an error", () => {
  for (const code of ["^", "u", "n", "m"]) {
    const L = base(); L.tiles[2] = "#" + code + "..#";
    assert.ok(validateLevel(L).errors.some((e) => /pencilStart/.test(e)), `start in '${code}' should be an error`);
  }
});

test("both players in one start cell is an error", () => {
  const L = base(); L.eraserStart = [1, 3];
  assert.ok(validateLevel(L).errors.some((e) => /same cell/.test(e)));
});

test("a door may sit behind paper or in a portal exit", () => {
  const paper = base(); paper.tiles[2] = "#.p.#"; paper.pencilDoor = [2, 3];
  assert.deepEqual(validateLevel(paper).errors, [], "a door behind paper is valid");
  const portal = base(); portal.tiles[2] = "#.nm#"; portal.tiles[1] = "#...#"; portal.eraserDoor = [2, 3];
  assert.ok(!validateLevel(portal).errors.some((e) => /eraserDoor/.test(e)), "a door in a portal exit is valid");
});

test("a door walled off by permanent walls cannot be reached", () => {
  const L = base();
  L.tiles = ["#######", "#.#...#", "#.#...#", "#######"];
  L.width = 7; L.height = 4;
  L.pencilStart = [1, 3]; L.eraserStart = [3, 3]; L.pencilDoor = [5, 3]; L.eraserDoor = [3, 3];
  // Row 2 is open to the right but the wall at x=2 splits the room: the pencil at x=1 cannot reach x=5.
  const r = validateLevel(L);
  assert.ok(r.errors.some((e) => /pencil door.*cannot be reached/.test(e)), JSON.stringify(r.errors));
});

test("a door reachable only through a portal pair is accepted, and fails without the portal", () => {
  // Left and right halves are split by a wall. The pencil on the left reaches its door on the
  // right only by walking up into the n portal, which puts it out at the m portal.
  const rows = ["#######", "#n#...#", "#.#.m.#", "#######"];
  const L = { ...base(), width: 7, height: 4, tiles: rows,
    pencilStart: [1, 3], eraserStart: [5, 3], pencilDoor: [5, 3], eraserDoor: [4, 3] };
  assert.ok(!validateLevel(L).errors.some((e) => /cannot be reached/.test(e)), JSON.stringify(validateLevel(L).errors));
  const walled = { ...L, tiles: rows.map((r) => r.replace(/[nm]/g, "#")) };
  assert.ok(validateLevel(walled).errors.some((e) => /pencil door.*cannot be reached/.test(e)), "without the portal the door is walled off");
});

test("checkpoints must be valid feet lines when present", () => {
  const ok = base(); ok.checkpoints = [[2, 3]];
  assert.deepEqual(validateLevel(ok).errors, []);
  const bad = base(); bad.checkpoints = [[2, 2]];
  assert.ok(validateLevel(bad).errors.some((e) => /checkpoint 0/.test(e)));
  const notArray = base(); notArray.checkpoints = "nope";
  assert.ok(validateLevel(notArray).errors.some((e) => /checkpoints must be an array/.test(e)));
});

test("a door above its own start row is an error (the player would be reset at once)", () => {
  const L = base();
  L.pencilDoor = [2, 2]; // the body would stand in row 1, but the pencil starts at feet line 3
  const r = validateLevel(L);
  assert.ok(r.errors.some((e) => /pencil door .* is above the pencil start/.test(e)), JSON.stringify(r.errors));
});

test("a door on the same row as its start, or below it, is fine", () => {
  const L = base();
  L.pencilDoor = [2, 3]; L.eraserDoor = [1, 3];
  assert.deepEqual(validateLevel(L).errors, []);
});
