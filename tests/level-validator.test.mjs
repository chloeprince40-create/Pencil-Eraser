import { test } from "node:test";
import assert from "node:assert/strict";
import { validateLevel, validateLevels } from "../level-validator.js";
import { LEVELS } from "../levels.js";

const base = () => ({
  id: 99, name: "Test", par: 60, width: 5, height: 4,
  tiles: ["#####", "#...#", "#...#", "#####"],
  pencilStart: [1, 2], eraserStart: [2, 2], pencilDoor: [3, 2], eraserDoor: [3, 2], switches: [],
});

test("every shipped level passes validation", () => {
  const r = validateLevels(LEVELS);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  for (const [id, v] of Object.entries(r.levels)) assert.deepEqual(v.warnings, [], `level ${id} warnings`);
});

test("a minimal valid level passes", () => {
  const L = base();
  L.pencilDoor = [3, 2]; L.eraserDoor = [1, 2];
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
  const L = base(); L.tiles[2] = "#.g.#";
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
