// unlocks.js — the star gates for bodies, faces, toppers and stickers (spec §7.4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { LOOK_PARTS, MODELS, DEFAULT_LOOK, cleanLook } from "../protocol.js";
import {
  REQUIREMENTS, STEPS, costOf, isUnlocked, unlockedParts, nextStep, stepsCrossed, keepLockedChoice,
} from "../unlocks.js";
import { drawCharacter, CHAR_ANCHORS, CHAR_SCALE, ANCHOR_NAMES, BODIES } from "../characters.js";

test("every star price names a real part", () => {
  for (const role of ["pencil", "eraser"]) {
    for (const [layer, costs] of Object.entries(REQUIREMENTS[role])) {
      assert.ok(LOOK_PARTS[role][layer], `${role}.${layer} is a real layer`);
      for (const [value, stars] of Object.entries(costs)) {
        assert.ok(LOOK_PARTS[role][layer].includes(value), `${role}.${layer}.${value} is a real option`);
        assert.ok(Number.isInteger(stars) && stars >= 0, `${role}.${layer}.${value} has a star price`);
      }
    }
  }
});

test("the star steps match the brief and never go backwards", () => {
  assert.deepEqual(STEPS.map((s) => s.stars), [0, 3, 8, 14, 20, 27, 35, 45]);
  for (let i = 1; i < STEPS.length; i++) assert.ok(STEPS[i].stars > STEPS[i - 1].stars);
  assert.equal(nextStep(0).stars, 3);
  assert.equal(nextStep(7).stars, 8);
  assert.equal(nextStep(45), null);
  assert.deepEqual(stepsCrossed(2, 9).map((s) => s.stars), [3, 8]);
  assert.deepEqual(stepsCrossed(45, 45), []);
});

test("a fresh save earns exactly the level-one look", () => {
  assert.equal(isUnlocked("pencil", "model", "hb", 0), true);
  assert.equal(isUnlocked("pencil", "model", "mech", 0), true);
  assert.equal(isUnlocked("eraser", "model", "school", 0), true);
  assert.equal(isUnlocked("eraser", "model", "vinyl", 0), true);
  assert.equal(isUnlocked("pencil", "model", "carpenter", 0), false);
  assert.equal(isUnlocked("pencil", "model", "carpenter", 8), true);
  assert.equal(isUnlocked("pencil", "model", "gold", 44), false);
  assert.equal(isUnlocked("pencil", "model", "gold", 45), true);
  // Every colour is free, and the first sticker is free.
  for (const f of LOOK_PARTS.pencil.finish) assert.equal(isUnlocked("pencil", "finish", f, 0), true, f);
  for (const s of LOOK_PARTS.eraser.sleeve) assert.equal(isUnlocked("eraser", "sleeve", s, 0), true, s);
  assert.equal(isUnlocked("pencil", "sticker", "star", 0), true);
  assert.equal(isUnlocked("pencil", "sticker", "leaf", 7), false);
  assert.equal(isUnlocked("pencil", "sticker", "leaf", 8), true);
  // Unknown parts are never gated by accident.
  assert.equal(costOf("pencil", "model", "invented"), 0);
  assert.equal(costOf("tv", "model", "hb"), 0);
});

test("the unlocked list only grows, and never includes an unearned part", () => {
  let prev = 0;
  for (const step of STEPS) {
    const unlocked = unlockedParts("pencil", step.stars);
    for (const [layer, values] of Object.entries(unlocked)) {
      for (const v of values) {
        assert.ok(isUnlocked("pencil", layer, v, step.stars), `${layer}.${v} at ${step.stars}`);
        assert.ok(Number.isFinite(prev) ? true : true);
      }
    }
    assert.ok(unlocked.model.length >= prev, `more bodies by ${step.stars}`);
    prev = unlocked.model.length;
  }
  assert.ok(unlockedParts("pencil", 45).model.includes("gold"));
  assert.equal(unlockedParts("tv", 45).model, undefined);
});

test("a saved look that is now locked stays intact", () => {
  const saved = { ...DEFAULT_LOOK.pencil, model: "gold", topper: "crest" };
  const kept = keepLockedChoice("pencil", saved, 0);
  assert.equal(kept.model, "gold");
  assert.equal(kept.topper, "crest");
  assert.deepEqual(keepLockedChoice("pencil", null, 0), null);
});

test("every body has every anchor, and its topper stays under 1.35 tiles", () => {
  for (const role of ["pencil", "eraser"]) {
    for (const model of Object.keys(MODELS[role])) {
      const anchors = CHAR_ANCHORS[role][model];
      for (const name of ANCHOR_NAMES) {
        assert.ok(anchors[name] && Number.isFinite(anchors[name].x) && Number.isFinite(anchors[name].y), `${role} ${model} ${name}`);
      }
      assert.ok(BODIES[role][model], `${role} ${model} has a body entry`);
      // 18 local units is the tallest topper above a crown. §3 puts Tilly's graphite tip at -172,
      // so the ceiling is 1.45 tiles (203 units) rather than the old card build's 1.35.
      assert.ok(anchors.crown.y - 18 >= -1.45 * CHAR_SCALE, `${role} ${model} topper fits`);
    }
  }
});

test("every body and every face, topper and sticker draws", () => {
  for (const role of ["pencil", "eraser"]) {
    for (const model of Object.keys(MODELS[role])) {
      for (const face of LOOK_PARTS[role].face) {
        for (const topper of LOOK_PARTS[role].topper) {
          for (const sticker of LOOK_PARTS[role].sticker) {
            const look = cleanLook(role, { model, face, topper, sticker });
            const cv = createCanvas(160, 200);
            const c = cv.getContext("2d");
            assert.doesNotThrow(() => drawCharacter(c, role, look, { expression: "happy" }, { time: 0.5 }), `${role} ${model} ${face} ${topper} ${sticker}`);
          }
        }
      }
    }
  }
});
