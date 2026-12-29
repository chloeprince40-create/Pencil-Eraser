// Solvability: every level must be won by its plan, using the same physics as the game (game.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS } from "../levels.js";
import { runLevel } from "./harness.mjs";
import { PLANS } from "./plans.mjs";

export const dt = 1/60;

for (const L of LEVELS) {
  test(`level ${L.id} (${L.name}) has a written intended solution`, () => {
    const plan = PLANS[L.id];
    assert.ok(Array.isArray(plan) && plan.length > 0, 'every level needs a plan in tests/plans.mjs');
  });
}

for (const L of LEVELS) {
  test(`level ${L.id} (${L.name}) is solvable with the planned ink and dust`, () => {
    const r = runLevel(L, PLANS[L.id] || []);
    assert.equal(r.won, true, JSON.stringify(r));
  });
}

// A player can wait before moving, and timed gates are the only thing that depends on the clock.
// Every level must still be won however long the player waits first.
for (const L of LEVELS) {
  test(`level ${L.id} (${L.name}) is still won after the player waits first`, () => {
    for (const delay of [0.3, 1.1, 2.7, 3.9]) {
      const r = runLevel(L, [{ wait: delay }, ...(PLANS[L.id] || [])]);
      assert.equal(r.won, true, `delay ${delay}: ${JSON.stringify(r)}`);
    }
  });
}
