// Gamepad mapping on the TV: stick and D-pad directions, dead zone, Start edge, merge with phones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gamepadIntent, readGamepads, mergeIntent, PressEdge, GAMEPAD } from "../gamepad.js";

const pad = ({ x = 0, buttons = {}, mapping = "standard", connected = true } = {}) => ({
  axes: [x, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!buttons[i] })), mapping, connected,
});

test("stick past the dead zone moves; inside it does not", () => {
  assert.equal(gamepadIntent(pad({ x: -0.9 })).left, true);
  assert.equal(gamepadIntent(pad({ x: 0.9 })).right, true);
  assert.equal(gamepadIntent(pad({ x: 0.2 })).right, false, "inside the dead zone");
  assert.equal(gamepadIntent(pad({ x: -0.2 })).left, false, "inside the dead zone");
});

test("D-pad moves the same way as the stick", () => {
  assert.equal(gamepadIntent(pad({ buttons: { [GAMEPAD.dpadLeft]: 1 } })).left, true);
  assert.equal(gamepadIntent(pad({ buttons: { [GAMEPAD.dpadRight]: 1 } })).right, true);
});

test("missing, disconnected or malformed pads give no intent", () => {
  assert.equal(gamepadIntent(null), null);
  assert.equal(gamepadIntent(pad({ connected: false })), null);
  assert.equal(gamepadIntent({ axes: [] }), null, "no buttons array");
});

test("readGamepads keeps up to two standard-layout pads and skips the rest", () => {
  const list = [null, pad({ mapping: "" }), pad(), pad({ connected: false }), pad(), pad()];
  const got = readGamepads(list);
  assert.equal(got.length, 2);
  assert.equal(readGamepads(undefined).length, 0);
});

test("Start reports once per press, not while held", () => {
  const e = new PressEdge();
  const seq = [false, true, true, true, false, true];
  const out = seq.map((p) => e.update(p));
  assert.deepEqual(out, [false, true, false, false, false, true]);
});

test("the phone wins while it presses, and a pad cannot cancel it", () => {
  // A drifting stick must never cancel a phone press: want = right - left would be 0 and the player
  // would stand still with a finger on the glass.
  assert.deepEqual(mergeIntent({ left: false, right: true }, { left: true, right: false }), { left: false, right: true });
  assert.deepEqual(mergeIntent({ left: true, right: false }, { left: false, right: true }), { left: true, right: false });
  // A neutral phone lets the pad drive, which is how a TV can be played without phones.
  assert.deepEqual(mergeIntent({ left: false, right: false }, { left: false, right: true }), { left: false, right: true });
  assert.deepEqual(mergeIntent(undefined, { left: true, right: false }), { left: true, right: false });
  assert.deepEqual(mergeIntent(undefined, null), { left: false, right: false });
});

test("a source that reports both directions at once counts as no input", () => {
  assert.deepEqual(mergeIntent({ left: false, right: false }, { left: true, right: true }), { left: false, right: false });
  assert.deepEqual(mergeIntent({ left: true, right: true }, null), { left: false, right: false });
});
