// Fixed-step clock: the simulation runs in 1/60 s steps whatever the TV's frame rate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSimClock, SIM_STEP, MAX_FRAME_S, MAX_STEPS_PER_FRAME } from "../sim-clock.js";

function run(fps, seconds) {
  const c = createSimClock();
  const frames = Math.round(fps * seconds);
  let steps = 0;
  for (let i = 0; i < frames; i++) steps += c.advance(1 / fps);
  return steps;
}

test("at 60 fps every frame runs one step, with no drift over ten seconds", () => {
  assert.ok(Math.abs(run(60, 10) - 600) <= 1);
});

test("at 144 fps the simulation still runs at real speed (60 steps a second)", () => {
  assert.ok(Math.abs(run(144, 10) - 600) <= 2);
});

test("a slow TV runs at real speed, not in slow motion", () => {
  // 20 fps and 5 fps: one second of real time is 60 steps of game time.
  assert.ok(Math.abs(run(20, 1) - 60) <= 1, "20 fps");
  assert.ok(Math.abs(run(5, 10) - 600) <= 1, "5 fps (each frame adds 0.2 s, under the cap)");
});

test("a very long frame is capped: no more than MAX_STEPS_PER_FRAME steps and no backlog", () => {
  const c = createSimClock();
  assert.equal(c.advance(10), MAX_STEPS_PER_FRAME, "a 10 s frame is capped");
  assert.equal(c.advance(1 / 60), 1, "the next normal frame runs one step, not the dropped backlog");
  assert.ok(MAX_FRAME_S * 60 <= MAX_STEPS_PER_FRAME + 1e-9, "the cap in steps matches the cap in seconds");
});

test("bad frame times add nothing", () => {
  const c = createSimClock();
  assert.equal(c.advance(0), 0);
  assert.equal(c.advance(-1), 0);
  assert.equal(c.advance(NaN), 0);
  assert.equal(c.advance(undefined), 0);
});

test("reset forgets leftover time, so a resumed game does not catch up", () => {
  const c = createSimClock();
  c.advance(SIM_STEP * 0.9);          // leftover, below one step
  c.reset();
  assert.equal(c.advance(SIM_STEP * 0.2), 0, "the leftover 0.9 step was dropped");
});
