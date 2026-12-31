// Solvability: every level must be won by its plan, using the same physics as the game (game.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS } from "../levels.js";
import { runLevel, withoutRubs, withoutStrokes } from "./harness.mjs";
import { PLANS, BLOCKED } from "./plans.mjs";

export const dt = 1/60;

for (const L of LEVELS) {
  test(`level ${L.id} (${L.name}) has a written intended solution`, () => {
    const plan = PLANS[L.id];
    assert.ok(Array.isArray(plan) && plan.length > 0, 'every level needs a plan in tests/plans.mjs');
  });
}

for (const L of LEVELS) {
  // A stage an actor makes impossible is not quietly skipped: it is asserted unwinnable, and the
  // reason is printed here and recorded in tests/plans.mjs BLOCKED for the milestone report.
  if (BLOCKED[L.id]) {
    test(`level ${L.id} (${L.name}) is blocked by an actor, not by its layout`, () => {
      const r = runLevel(L, PLANS[L.id] || []);
      assert.equal(r.won, false, `unexpectedly won: ${JSON.stringify(r)}`);
      assert.ok(BLOCKED[L.id].length > 40, 'a blocked stage needs its reason written down');
    });
    continue;
  }
  test(`level ${L.id} (${L.name}) is solvable with the planned ink and dust`, () => {
    const r = runLevel(L, PLANS[L.id] || []);
    assert.equal(r.won, true, JSON.stringify(r));
  });
}

// Co-op, proved rather than claimed: no level may be won by one role alone. Re-play every plan with
// the eraser's rubbing removed, then with the pencil's ink removed; both must fail to win.
for (const L of LEVELS) {
  test(`level ${L.id} (${L.name}) cannot be finished by the pencil alone`, () => {
    const plan = PLANS[L.id] || [];
    assert.ok(plan.some((st) => st.rub || st.rubAt || st.rubV || st.rubLine), "the plan rubs something");
    const r = runLevel(L, withoutRubs(plan));
    assert.equal(r.won, false, `won without the eraser: ${JSON.stringify(r)}`);
  });
}

for (const L of LEVELS) {
  test(`level ${L.id} (${L.name}) cannot be finished by the eraser alone`, () => {
    const plan = PLANS[L.id] || [];
    assert.ok(plan.some((st) => st.stroke || st.draw || st.drawAt), "the plan draws something");
    const r = runLevel(L, withoutStrokes(plan));
    assert.equal(r.won, false, `won without the pencil: ${JSON.stringify(r)}`);
  });
}

// A player can wait before moving, and timed gates are the only thing that depends on the clock.
// Every level without actors must still be won however long the player waits first. With actors the
// stage runs on its own clock, so a plan waits for its window instead (see `until` in the harness).
for (const L of LEVELS) {
  if ((L.actors || []).length) continue;
  test(`level ${L.id} (${L.name}) is still won after the player waits first`, () => {
    for (const delay of [0.3, 1.1, 2.7, 3.9]) {
      const r = runLevel(L, [{ wait: delay }, ...(PLANS[L.id] || [])]);
      assert.equal(r.won, true, `delay ${delay}: ${JSON.stringify(r)}`);
    }
  });
}
