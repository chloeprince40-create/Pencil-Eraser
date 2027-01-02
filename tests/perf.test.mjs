// The TV's picture follows the device: a slow browser draws fewer pixels, a fast one draws more,
// and the scale never leaves 0.6..1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseRenderScale, clampScale, MIN_RENDER_SCALE, SLOW_FRAME_MS, FAST_FRAME_MS } from "../perf.js";

test("a slow frame time lowers the render scale in steps", () => {
  let s = 1;
  s = chooseRenderScale(s, 33);
  assert.ok(s < 1, "a slow frame lowers the scale");
  assert.ok(Math.abs(s - 0.85) < 1e-9, `one step down, got ${s}`);
});

test("a fast frame time raises it again, never past 1", () => {
  let s = 0.7;
  s = chooseRenderScale(s, 8);
  assert.ok(s > 0.7, "a fast frame raises the scale");
  for (let i = 0; i < 20; i++) s = chooseRenderScale(s, 8);
  assert.equal(s, 1, "the scale stops at 1");
});

test("a frame time inside the band keeps the scale", () => {
  assert.equal(chooseRenderScale(0.85, 18), 0.85);
  assert.equal(chooseRenderScale(1, FAST_FRAME_MS + 1), 1);
  assert.equal(chooseRenderScale(1, SLOW_FRAME_MS), 1);
});

test("the scale never goes below the floor or above 1, whatever the input", () => {
  let s = 1;
  for (let i = 0; i < 30; i++) s = chooseRenderScale(s, 200);
  assert.equal(s, MIN_RENDER_SCALE, "the floor holds");
  assert.equal(clampScale(5), 1);
  assert.equal(clampScale(-2), MIN_RENDER_SCALE);
  assert.equal(clampScale("nope"), 1);
  assert.equal(chooseRenderScale(1, 0), 1, "a zero frame time changes nothing");
  assert.equal(chooseRenderScale(1, NaN), 1, "a missing frame time changes nothing");
});

test("the floor still fits a level to a 1080p TV", () => {
  // The cap divides the allowed pixels by the render scale, so the floor must stay usable.
  const px = 1152 * MIN_RENDER_SCALE;
  assert.ok(px >= 640, `the smallest picture is ${Math.round(px)}px wide`);
});
