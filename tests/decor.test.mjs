// Desk props: decoration only. They must stay on the desk, outside the level grid, for every level.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deskProps, PROP_KINDS, PROP_SIDE } from "../decor.js";
import { LEVELS } from "../levels.js";

// The same fit the board uses (app.js origin()).
function fit(L, w, h) {
  const t = Math.min((w * 0.92) / L.width, (h * 0.9) / L.height);
  return { t, ox: (w - L.width * t) / 2, oy: (h - L.height * t) / 2 };
}

const SIZES = [[1280, 720], [1920, 1080], [640, 360], [390, 844]];

test("desk props stay outside the grid and inside the canvas, for every level and screen", () => {
  for (const L of LEVELS) {
    for (const [w, h] of SIZES) {
      const { t, ox, oy } = fit(L, w, h);
      const gx0 = ox, gx1 = ox + L.width * t, gy0 = oy, gy1 = oy + L.height * t;
      for (const p of deskProps(L.id, L, t, ox, oy)) {
        const r = p.side * Math.SQRT1_2; // half the diagonal: covers any rotation
        const dx = Math.max(gx0 - p.x, 0, p.x - gx1), dy = Math.max(gy0 - p.y, 0, p.y - gy1);
        assert.ok(Math.hypot(dx, dy) >= r, `level ${L.id} at ${w}x${h}: prop touches the grid`);
        assert.ok(p.x - r >= 0 && p.x + r <= w && p.y - r >= 0 && p.y + r <= h, `level ${L.id} at ${w}x${h}: prop leaves the canvas`);
      }
    }
  }
});

test("desk props are deterministic and use known kinds", () => {
  const L = LEVELS[0];
  const { t, ox, oy } = fit(L, 1280, 720);
  const a = deskProps(L.id, L, t, ox, oy), b = deskProps(L.id, L, t, ox, oy);
  assert.deepEqual(a, b);
  assert.equal(a.length, 2);
  for (const p of a) assert.ok(PROP_KINDS.includes(p.kind));
  assert.equal(PROP_SIDE, 0.26);
});

test("levels get different props (not all the same)", () => {
  const kinds = new Set();
  for (const L of LEVELS) {
    const { t, ox, oy } = fit(L, 1280, 720);
    for (const p of deskProps(L.id, L, t, ox, oy)) kinds.add(p.kind);
  }
  assert.ok(kinds.size >= 4, `only ${kinds.size} kinds used across the levels`);
});
