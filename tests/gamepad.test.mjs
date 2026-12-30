// Gamepad mapping on the TV: stick and D-pad directions, dead zone, Start edge, merge with phones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gamepadIntent, readGamepads, mergeIntent, PressEdge, GAMEPAD, createPadGate } from "../gamepad.js";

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

// §94 — stale input after a state change.
test("a pad held across a state change is ignored until it is released", () => {
  const gate = createPadGate();
  const held = { connected: true, mapping: "standard", axes: [0, 0], buttons: [] };
  held.buttons[14] = { pressed: true }; // D-pad left, held through a pause
  held.buttons[9] = { pressed: true };  // Start, held through the same pause
  gate.reset([held, null]);
  const whileHeld = gate.filter(gamepadIntent(held), 0);
  assert.equal(whileHeld.left, false, "a held direction does not leak into the new state");
  assert.equal(whileHeld.start, false, "a held Start does not toggle pause again");
  // Release: the channel comes back, and the next press is live.
  const released = { connected: true, mapping: "standard", axes: [0, 0], buttons: [{ pressed: false }, { pressed: false }, { pressed: false }] };
  released.buttons[14] = { pressed: false };
  released.buttons[9] = { pressed: false };
  gate.filter(gamepadIntent(released), 0);
  const again = gate.filter(gamepadIntent(held), 0);
  assert.equal(again.left, true);
  assert.equal(again.start, true);
});

test("a pad that was not held at the change keeps working immediately", () => {
  const gate = createPadGate();
  const pad = { connected: true, mapping: "standard", axes: [0.9, 0], buttons: [] };
  gate.reset([pad, null]);
  // The stick was already over the deadzone: hold it off until it returns to centre once.
  assert.equal(gate.filter(gamepadIntent(pad), 0).right, false);
  const centred = { connected: true, mapping: "standard", axes: [0, 0], buttons: [] };
  gate.filter(gamepadIntent(centred), 0);
  assert.equal(gate.filter(gamepadIntent(pad), 0).right, true);
});

test("left then right during a level never cancel when only one source is live", () => {
  // The reported bug: mid-level, left/right appeared to die because phone and pad fought.
  const frames = [
    mergeIntent({ left: true, right: false }, null),
    mergeIntent({ left: true, right: false }, { left: false, right: false }),
    mergeIntent({ left: false, right: false }, { left: false, right: true }),
    mergeIntent({ left: false, right: true }, { left: false, right: false }),
    mergeIntent({ left: false, right: false }, { left: false, right: false }),
  ];
  assert.deepEqual(frames[0], { left: true, right: false });
  assert.deepEqual(frames[1], { left: true, right: false });
  assert.deepEqual(frames[2], { left: false, right: true });
  assert.deepEqual(frames[3], { left: false, right: true });
  assert.deepEqual(frames[4], { left: false, right: false }, "neutral is actually neutral");
});

test("a pad that reconnects after a disconnect is live once it recentres", () => {
  const gate = createPadGate();
  const held = pad({ x: -0.9 });
  gate.reset([held, null]);
  assert.equal(gate.filter(gamepadIntent(held), 0).left, false, "held left is latched off");
  gate.clear();
  const centred = pad({ x: 0 });
  gate.reset([centred, null]);
  assert.equal(gate.filter(gamepadIntent(pad({ x: -0.9 })), 0).left, true, "a fresh pad can steer");
});

test("filtering one pad leaves the other pad alone", () => {
  const gate = createPadGate();
  const a = { connected: true, mapping: "standard", axes: [0, 0], buttons: [] };
  a.buttons[15] = { pressed: true };
  const b = { connected: true, mapping: "standard", axes: [0, 0], buttons: [] };
  gate.reset([a, b]);
  assert.equal(gate.filter(gamepadIntent(a), 0).right, false);
  const bNow = { connected: true, mapping: "standard", axes: [0, 0], buttons: [] };
  bNow.buttons[15] = { pressed: true };
  assert.equal(gate.filter(gamepadIntent(bNow), 1).right, true);
});
