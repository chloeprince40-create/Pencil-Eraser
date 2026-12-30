// Desk props: decoration only. They must stay on the desk, outside the level grid, for every level.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deskProps, PROP_KINDS, PROP_SIDE, boardFit } from "../decor.js";
import { LEVELS } from "../levels.js";

// The same fit the board uses (app.js origin()).
const fit = (L, w, h) => boardFit(L, w, h);

// Canvas sizes measured on the TV (the play canvas is smaller than the window: the HUD takes the top),
// plus the window sizes they come from.
const SIZES = [[1248, 596], [1888, 956], [358, 720], [640, 360], [390, 844]];

test("desk props stay outside the grid and inside the canvas, for every level and screen", () => {
  for (const L of LEVELS) {
    for (const [w, h] of SIZES) {
      const { t, ox, oy } = fit(L, w, h);
      const gx0 = ox, gx1 = ox + L.width * t, gy0 = oy, gy1 = oy + L.height * t;
      for (const p of deskProps(L.id, L, t, ox, oy, w, h)) {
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
  const a = deskProps(L.id, L, t, ox, oy, 1280, 720), b = deskProps(L.id, L, t, ox, oy, 1280, 720);
  assert.deepEqual(a, b);
  assert.equal(a.length, 2);
  for (const p of a) assert.ok(PROP_KINDS.includes(p.kind));
  assert.equal(PROP_SIDE, 0.5);
});

test("levels get different props (not all the same)", () => {
  const kinds = new Set();
  for (const L of LEVELS) {
    const { t, ox, oy } = fit(L, 1280, 720);
    for (const p of deskProps(L.id, L, t, ox, oy, 1280, 720)) kinds.add(p.kind);
  }
  assert.ok(kinds.size >= 4, `only ${kinds.size} kinds used across the levels`);
});

// Tutorial cards: the keys a level brings in, and a text in both languages for every key.
import { levelTipKeys, TIP_FOR } from "../decor.js";
import { readFileSync } from "node:fs";

test("a level's tutorial keys match the elements it uses", () => {
  assert.deepEqual(levelTipKeys({ tiles: ["#.^.b"], switches: [] }).sort(), ["tipBand", "tipScissors"]);
  assert.deepEqual(levelTipKeys({ tiles: ["#...."], switches: [{ id: 1 }] }), ["tipButton"]);
  assert.deepEqual(levelTipKeys({ tiles: ["#...."], switches: [] }), []);
  assert.equal(levelTipKeys({ tiles: ["p"], switches: [] })[0], TIP_FOR.p);
});

test("every tutorial key has an English and a French text in app.js", () => {
  const src = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const keys = new Set([...Object.values(TIP_FOR), "tipButton", "tipGot"]);
  for (const k of keys) {
    const n = src.split(new RegExp(`\\b${k}:`)).length - 1;
    assert.ok(n >= 2, `${k} has ${n} text(s), needs one per language`);
  }
});

test("every level's tutorial keys are known", () => {
  const known = new Set([...Object.values(TIP_FOR), "tipButton"]);
  for (const L of LEVELS) for (const k of levelTipKeys(L)) assert.ok(known.has(k), `level ${L.id}: ${k}`);
});
