// Unit tests for the shared protocol rules: frame parsing, message validation, rate limits.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITS, parseFrame, validatePhoneMessage, isValidRoomCode, isValidPlayerId,
  isValidToken, RateLimiter, rateClassFor, PROTOCOL_VERSION,
} from "../protocol.js";

const pt = (x, y) => ({ x, y });

test("protocol version is 2", () => {
  assert.equal(PROTOCOL_VERSION, 2);
});

test("parseFrame rejects malformed, non-object and oversized frames", () => {
  assert.equal(parseFrame("{not json").reason, "bad_json");
  assert.equal(parseFrame("[1,2]").reason, "not_object");
  assert.equal(parseFrame("null").reason, "not_object");
  assert.equal(parseFrame(42).reason, "not_text");
  assert.equal(parseFrame("x".repeat(LIMITS.rawBytes + 1)).reason, "too_large");
  assert.equal(parseFrame("x".repeat(LIMITS.tvRawBytes + 1), LIMITS.tvRawBytes).reason, "too_large");
  assert.deepEqual(parseFrame('{"type":"ping"}'), { ok: true, msg: { type: "ping" } });
});

test("input frames are rebuilt with known fields only", () => {
  const r = validatePhoneMessage({ type: "input", left: true, extra: "smuggled", seq: 3, drawStroke: [pt(1, 2)] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { type: "input", left: true, right: false, draw: false, rub: false, pause: false, drawStroke: [pt(1, 2)], rubStroke: [], seq: 3 });
});

test("input frames reject non-boolean flags, bad seq and bad coordinates", () => {
  assert.equal(validatePhoneMessage({ type: "input", left: "yes" }).reason, "bad_left");
  assert.equal(validatePhoneMessage({ type: "input", seq: -1 }).reason, "bad_seq");
  assert.equal(validatePhoneMessage({ type: "input", seq: 1.5 }).reason, "bad_seq");
  assert.equal(validatePhoneMessage({ type: "input", drawStroke: [pt(NaN, 0)] }).reason, "bad_coord");
  assert.equal(validatePhoneMessage({ type: "input", drawStroke: [pt(Infinity, 0)] }).reason, "bad_coord");
  assert.equal(validatePhoneMessage({ type: "input", drawStroke: [pt(LIMITS.coordAbs + 1, 0)] }).reason, "bad_coord");
  assert.equal(validatePhoneMessage({ type: "input", drawStroke: [null] }).reason, "bad_point");
  assert.equal(validatePhoneMessage({ type: "input", drawStroke: "nope" }).reason, "stroke_not_array");
});

test("strokes are capped in point count", () => {
  const long = Array.from({ length: LIMITS.strokePoints + 1 }, (_, i) => pt(i % 10, 0));
  assert.equal(validatePhoneMessage({ type: "draw", stroke: long }).reason, "stroke_too_long");
  const ok = Array.from({ length: LIMITS.strokePoints }, (_, i) => pt(i % 10, 0));
  assert.equal(validatePhoneMessage({ type: "draw", id: 7, stroke: ok }).ok, true);
});

test("draw and rub need a non-empty stroke and a short id", () => {
  assert.equal(validatePhoneMessage({ type: "rub", stroke: [] }).reason, "empty_stroke");
  assert.equal(validatePhoneMessage({ type: "rub", stroke: [pt(1, 1)], id: "x".repeat(LIMITS.idMaxLength + 1) }).reason, "bad_id");
  assert.equal(validatePhoneMessage({ type: "rub", stroke: [pt(1, 1)], id: { a: 1 } }).reason, "bad_id");
});

test("unknown types and non-object messages are rejected", () => {
  assert.equal(validatePhoneMessage({ type: "toPhone" }).reason, "bad_type");
  assert.equal(validatePhoneMessage({ type: "hack" }).reason, "bad_type");
  assert.equal(validatePhoneMessage({}).reason, "bad_type");
  assert.equal(validatePhoneMessage("input").reason, "not_object");
  assert.equal(validatePhoneMessage(null).reason, "not_object");
});

test("select levels are integers in range", () => {
  assert.deepEqual(validatePhoneMessage({ type: "select", level: 3 }).value, { type: "select", level: 3 });
  assert.equal(validatePhoneMessage({ type: "select", level: -1 }).reason, "bad_level");
  assert.equal(validatePhoneMessage({ type: "select", level: 0 }).reason, "bad_level");
  assert.equal(validatePhoneMessage({ type: "select", level: 1.2 }).reason, "bad_level");
  assert.equal(validatePhoneMessage({ type: "select", level: "3" }).reason, "bad_level");
  assert.equal(validatePhoneMessage({ type: "select", level: LIMITS.maxLevel + 1 }).reason, "bad_level");
});

test("control messages pass with only their type", () => {
  for (const t of ["retry", "next", "pauseToggle", "pause", "ping"]) {
    assert.deepEqual(validatePhoneMessage({ type: t, junk: 1 }).value, { type: t });
  }
});

test("room code, player id and token formats", () => {
  assert.equal(isValidRoomCode("AB12"), true);
  assert.equal(isValidRoomCode("ab12"), false);
  assert.equal(isValidRoomCode("ABCDE"), false);
  assert.equal(isValidRoomCode(undefined), false);
  assert.equal(isValidPlayerId("3f2a9c1e-0000-4000-8000-000000000001"), true);
  assert.equal(isValidPlayerId("short"), false);
  assert.equal(isValidPlayerId("has space in it"), false);
  assert.equal(isValidPlayerId("x".repeat(LIMITS.idMaxLength + 1)), false);
  assert.equal(isValidToken("abcd"), true);
  assert.equal(isValidToken("abc"), false);
  assert.equal(isValidToken(12345), false);
});

test("rate limiter allows a burst, then refills at the class rate", () => {
  const rl = new RateLimiter({ test: { rate: 2, burst: 3 } });
  const t0 = 1000;
  assert.equal(rl.take("test", t0), true);
  assert.equal(rl.take("test", t0), true);
  assert.equal(rl.take("test", t0), true);
  assert.equal(rl.take("test", t0), false);
  assert.equal(rl.violations, 1);
  assert.equal(rl.take("test", t0 + 500), true);   // 2 tokens/s, so 0.5 s gives one token
  assert.equal(rl.take("test", t0 + 500), false);
  assert.equal(rl.take("unknown", t0), false);
});

test("rate limits are separate per class", () => {
  const rl = new RateLimiter({ a: { rate: 0, burst: 1 }, b: { rate: 0, burst: 1 } });
  assert.equal(rl.take("a", 0), true);
  assert.equal(rl.take("a", 0), false);
  assert.equal(rl.take("b", 0), true);
});

test("rate classes: input and strokes have their own budgets, TV traffic is admin", () => {
  assert.equal(rateClassFor("input", "phone"), "input");
  assert.equal(rateClassFor("draw", "phone"), "stroke");
  assert.equal(rateClassFor("rub", "phone"), "stroke");
  assert.equal(rateClassFor("select", "phone"), "control");
  assert.equal(rateClassFor("ping", "phone"), "ping");
  assert.equal(rateClassFor("broadcast", "tv"), "admin");
  assert.equal(rateClassFor("toPhone", "tv"), "admin");
});

import { reconnectDelayMs, RECONNECT, RATE_CLASSES, padPointToWorld, worldToPadPixel, PAD_SPAN } from "../protocol.js";

test("reconnect delay backs off from 1.2 s, caps at 10 s, and adds bounded jitter", () => {
  const none = () => 0, max = () => 0.999999;
  assert.equal(reconnectDelayMs(0, none), RECONNECT.baseMs);
  assert.equal(reconnectDelayMs(1, none), 2400);
  assert.equal(reconnectDelayMs(2, none), 4800);
  assert.equal(reconnectDelayMs(3, none), 9600);
  assert.equal(reconnectDelayMs(4, none), RECONNECT.capMs);
  assert.equal(reconnectDelayMs(50, none), RECONNECT.capMs, "huge attempt counts stay capped");
  assert.equal(reconnectDelayMs(Number.NaN, none), RECONNECT.baseMs, "bad input falls back to the base");
  assert.equal(reconnectDelayMs(0, max), RECONNECT.baseMs + RECONNECT.jitterMs - 1);
  assert.ok(reconnectDelayMs(9, max) <= RECONNECT.capMs + RECONNECT.jitterMs);
});

test("skin messages accept only listed bodies and accessories", () => {
  assert.equal(validatePhoneMessage({ type: "skin", body: "pink", accessory: "bow" }).ok, true);
  assert.equal(validatePhoneMessage({ type: "skin", body: "yellow", accessory: "none" }).ok, true);
  assert.equal(validatePhoneMessage({ type: "skin", body: "neon", accessory: "none" }).reason, "bad_body");
  assert.equal(validatePhoneMessage({ type: "skin", body: 7, accessory: "none" }).reason, "bad_body");
  assert.equal(validatePhoneMessage({ type: "skin", body: "pink", accessory: "tiara" }).reason, "bad_accessory");
  assert.equal(validatePhoneMessage({ type: "skin", body: "pink", accessory: "crown" }).ok, true);
  assert.equal(validatePhoneMessage({ type: "skin", body: "red", accessory: "none" }).ok, true);
  assert.equal(validatePhoneMessage({ type: "skin", body: "mint", accessory: "none" }).ok, true);
  const ok = validatePhoneMessage({ type: "skin", body: "blue", accessory: "glasses", extra: "x" });
  assert.deepEqual(ok.value, { type: "skin", body: "blue", accessory: "glasses" });
});

test("a ready message is accepted from a phone", () => {
  assert.equal(validatePhoneMessage({ type: "ready" }).ok, true);
  assert.equal(validatePhoneMessage({ type: "ready" }).value.type, "ready");
});

test("skin messages have their own rate class with a slow refill", () => {
  assert.equal(rateClassFor("skin", "phone"), "skin");
  assert.ok(RATE_CLASSES.skin && RATE_CLASSES.skin.rate <= 1 && RATE_CLASSES.skin.burst >= 5);
});

test("the pad pointer maps to the same 10-tile span that the pad draws", () => {
  const rect = { left: 0, top: 0, width: 600, height: 600 };
  const me = { x: 4, y: 3 };
  const centre = padPointToWorld(300, 300, rect, me);
  assert.ok(Math.abs(centre.x - 4) < 1e-9 && Math.abs(centre.y - 3) < 1e-9, "pad centre is the player");
  // With PAD_SPAN = 10 the pad is 10 tiles wide, so the right edge is 5 tiles away.
  const edge = padPointToWorld(600, 300, rect, me);
  assert.ok(Math.abs(edge.x - 9) < 1e-9, `right edge should be +5 tiles, got ${edge.x}`);
  assert.equal(PAD_SPAN, 10);
  // worldToPadPixel is the inverse of padPointToWorld.
  const px = worldToPadPixel(9, 3, rect, me);
  assert.ok(Math.abs(px.px - 600) < 1e-9 && Math.abs(px.py - 300) < 1e-9, "inverse maps back to the edge");
});
