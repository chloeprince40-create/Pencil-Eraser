import { test } from "node:test";
import assert from "node:assert/strict";
import { WORLDS, worldOfLevel, levelIdsIn, validateWorlds } from "../worlds.js";
import { LEVELS } from "../levels.js";

test("the shipped worlds are valid for the shipped levels", () => {
  const r = validateWorlds(WORLDS, LEVELS);
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
});

test("the six worlds cover IDs 1 to 30, five levels each", () => {
  assert.equal(WORLDS.length, 6);
  assert.deepEqual(WORLDS.map((w) => w.name), ["The First Pass", "Marginalia", "The Struck Page", "The Red Pen", "Rewrite", "Final Proof"]);
  assert.deepEqual(WORLDS.map((w) => w.chapter), ["I", "II", "III", "IV", "V", "VI"], "chapters are numbered in order");
  for (const w of WORLDS) assert.equal(levelIdsIn(w).length, 5, w.name);
  assert.equal(WORLDS[5].last, 30);
});

test("worldOfLevel finds the world for every shipped level", () => {
  for (const L of LEVELS) assert.ok(worldOfLevel(L.id), `level ${L.id}`);
  assert.equal(worldOfLevel(6).name, "Marginalia");
  assert.equal(worldOfLevel(31), null);
});

test("overlap, gaps and a misplaced boss are caught", () => {
  const bad = [
    { id: 1, name: "a", first: 1, last: 5, status: "available", boss: null },
    { id: 2, name: "b", first: 5, last: 9, status: "available", boss: 7 },
  ];
  const r = validateWorlds(bad, LEVELS);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /levels 5 is in worlds|level 5/.test(e)));
  assert.ok(r.errors.some((e) => /boss must be its last level/.test(e)));
});

test("an available world may not list levels that do not exist", () => {
  const r = validateWorlds([{ id: 1, name: "x", first: 1, last: 31, status: "available", boss: null }], LEVELS);
  assert.ok(r.errors.some((e) => /missing level 31/.test(e)));
});
