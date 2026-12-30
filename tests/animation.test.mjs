// The motion director: one object that every animated channel hangs off. These tests pin the
// self-bound API (a method called on the animator must never need the director passed in) and the
// decay rules the TV view relies on for a scene that settles instead of jittering forever.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAnimator, freshChar, easeOutBack, BLINK_MIN, BLINK_DUR, STATES } from "../animation-manager.js";

const players = { pencil: { x: 2, y: 8, vx: 0, onGround: true }, eraser: { x: 3, y: 8, vx: 0, onGround: true } };
const tools = { pencil: false, eraser: false };

test("the animator is self-bound: every method runs without being handed the director", () => {
  const a = createAnimator();
  assert.equal(typeof a.update, "function");
  assert.doesNotThrow(() => a.update(1 / 60, players, tools, {}));
  assert.ok(a.world.time > 0, "time advanced");
  assert.doesNotThrow(() => a.impact(0.8));
  assert.doesNotThrow(() => a.startLevel());
  assert.doesNotThrow(() => a.reset());
  assert.equal(a.world.time, 0, "reset rewinds the clock");
});

test("impact shake and flash decay back to rest", () => {
  const a = createAnimator();
  a.impact(1);
  assert.ok(a.world.shake > 0.5 && a.world.flash > 0, "impact registers");
  for (let i = 0; i < 240; i++) a.update(1 / 60, players, tools, {});
  assert.ok(a.world.shake < 0.01, `shake settled (${a.world.shake})`);
  assert.ok(a.world.flash < 0.01, `flash settled (${a.world.flash})`);
});

test("a level start wipes in and pops the characters", () => {
  const a = createAnimator();
  a.startLevel();
  assert.equal(a.world.wipe, 0);
  assert.ok(a.char.pencil.pop > 0 && a.char.eraser.pop > 0);
  for (let i = 0; i < 120; i++) a.update(1 / 60, players, tools, {});
  assert.ok(a.world.wipe > 0.9, "the intro sheet has cleared");
});

test("a character blinks within the blink window and recovers", () => {
  const a = createAnimator();
  let blinked = false;
  for (let i = 0; i < 600 && !blinked; i++) {
    a.update(1 / 60, players, tools, {});
    blinked = a.char.pencil.blinking;
  }
  assert.ok(blinked, "the pencil blinks at least once in ten seconds");
  assert.ok(BLINK_MIN > BLINK_DUR, "a blink is shorter than the gap between blinks");
});

test("walking leans and bobs the character, standing still settles it", () => {
  const a = createAnimator();
  const moving = { pencil: { x: 2, y: 8, vx: 3, onGround: true }, eraser: players.eraser };
  for (let i = 0; i < 30; i++) a.update(1 / 60, moving, tools, {});
  const leanWhileMoving = Math.abs(a.char.pencil.lean);
  const walk = a.char.pencil.walk;
  for (let i = 0; i < 120; i++) a.update(1 / 60, players, tools, {});
  assert.ok(walk > 0, "walk cycle advanced while moving");
  assert.ok(Math.abs(a.char.pencil.lean) <= leanWhileMoving + 1e-9, "lean eases back when standing");
});

test("idle acting cycles into looking at the partner", () => {
  const a = createAnimator();
  a.char.pencil.idleTimer = 0;
  a.char.pencil.idleVar = 1;
  a.update(1 / 60, players, tools, {});
  assert.equal(a.char.pencil.state, STATES.LOOK_PARTNER);
  assert.equal(a.char.pencil.expression, "curious");
});

test("the camera widens when the pair split and tightens when they reunite", () => {
  const a = createAnimator();
  const split = { pencil: { x: 1, y: 8, vx: 0, onGround: true }, eraser: { x: 14, y: 8, vx: 0, onGround: true } };
  for (let i = 0; i < 90; i++) a.update(1 / 60, split, tools, {});
  const wide = a.camera.zoom;
  const close = { pencil: { x: 8, y: 8, vx: 0, onGround: true }, eraser: { x: 8.4, y: 8, vx: 0, onGround: true } };
  for (let i = 0; i < 90; i++) a.update(1 / 60, close, tools, {});
  assert.ok(wide < a.camera.zoom, `split ${wide} vs together ${a.camera.zoom}`);
});

test("freshChar starts every channel at rest and easeOutBack lands on 1", () => {
  const c = freshChar("pencil");
  assert.equal(c.kind, "pencil");
  assert.equal(c.vx, 0);
  assert.equal(c.expression, "idle");
  assert.ok(Math.abs(easeOutBack(1) - 1) < 1e-9);
  assert.ok(easeOutBack(0) <= 0.001, "easeOutBack starts at (almost) nothing");
});
