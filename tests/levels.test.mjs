// Solvability: every level must be won by its plan, using the same physics as the game (game.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { initState, step, TG_HALF } from "../game.js";
import { LEVELS } from "../levels.js";
import { applyStroke } from "./apply.mjs";
import { PLANS } from "./plans.mjs";

export const dt = 1/60;
function runLevel(level, plan) {
  const s = initState(level);
  const bad = [];
  let t = 0;
  const frame = (pIn, eIn) => {
    const pen = s.players.pencil, era = s.players.eraser;
    step(s, { pencil: pIn, eraser: eIn }, dt); t += dt;
    for (const ev of s.events) if (ev === 'fall' || ev === 'death') bad.push(ev + '@' + t.toFixed(2) + ' p=' + pen.x.toFixed(2) + ',' + pen.y.toFixed(2) + ' e=' + era.x.toFixed(2) + ',' + era.y.toFixed(2));
    return !s.won;
  };
  const pen0 = () => s.players.pencil, era0 = () => s.players.eraser;
  const dir = (cur, tgt) => (Math.abs(cur - tgt) < 0.12 ? 0 : (tgt > cur ? 1 : -1));
  for (const st of plan) {
    if (st.goto) {
      const g = st.goto;
      for (let k = 0; k < 900; k++) {
        const pen = pen0(), era = era0();
        const pd = g.p != null ? dir(pen.x, g.p) : 0, ed = g.e != null ? dir(era.x, g.e) : 0;
        const pDone = g.p == null || (pd === 0 && pen.onGround), eDone = g.e == null || (ed === 0 && era.onGround);
        if (pDone && eDone) break;
        if (!frame({ left: pd < 0, right: pd > 0 }, { left: ed < 0, right: ed > 0 })) break;
      }
    } else if (st.rubV) {
      const [x, y0, y1] = st.rubV; const pts = [];
      for (let y = y0; y >= y1 - 1e-6; y -= 0.2) pts.push({ x, y });
      applyStroke(s, 1, pts);
      for (let k = 0; k < 6; k++) frame({}, {});
    } else if (st.rub) {
      applyStroke(s, 1, [{ x: st.rub[0], y: st.rub[1] }]);
      for (let k = 0; k < 5; k++) frame({}, {});
    } else if (st.wait) {
      for (let k = 0; k < Math.round(st.wait*60); k++) frame({}, {});
    } else if (st.waitGate) {
      // Hold still until the timed gates are open and have at least st.waitGate seconds left.
      for (let k = 0; k < 60 * 12; k++) {
        const left = TG_HALF - (s.time % (2 * TG_HALF));
        if (s.tgOpen && left >= st.waitGate) break;
        frame({}, {});
      }
    } else if (st.stroke) {
      // Pencil stands still and lays a flat line along its feet level, as a player would.
      const [x0, x1] = st.stroke;
      const y = st.stroke.length > 2 ? st.stroke[2] : pen0().y;
      const pts = [];
      for (let x = x0; x <= x1 + 1e-6; x += 0.2) pts.push({ x: Math.min(x, x1), y });
      applyStroke(s, 0, pts);
      frame({}, {});
      for (let k = 0; k < 6; k++) frame({}, {});
    }
    if (s.won || bad.length) break;
  }
  for (let k = 0; k < 40 && !s.won; k++) frame({}, {});
  const pen = pen0(), era = era0();
  return { won: s.won, t: +t.toFixed(1), bad: bad.slice(0, 3), p: [pen.x.toFixed(2), pen.y.toFixed(2)], e: [era.x.toFixed(2), era.y.toFixed(2)], ink: +s.meters.pencil.toFixed(2) };
}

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
