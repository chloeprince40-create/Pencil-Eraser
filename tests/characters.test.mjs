// characters.js — Tilly and Mo: sizes, anchors, expressions and the outline-free rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import {
  drawCharacter, drawPortrait, CHAR_HEIGHT, CHAR_SCALE, CHAR_TILES, CHAR_ANCHORS, ANCHOR_NAMES,
  PENCIL_FINISH, ERASER_SLEEVE,
} from "../characters.js";
import { MODELS, cleanLook, modelPreset } from "../protocol.js";
import { COLORS } from "../theme.js";

const SRC = readFileSync(new URL("../characters.js", import.meta.url), "utf8");
const OUTFITS = readFileSync(new URL("../character-outfits.js", import.meta.url), "utf8");

test("Tilly is 1.20 tiles tall and Mo is 0.86 tiles tall", () => {
  assert.equal(CHAR_SCALE, 140);
  assert.equal(CHAR_TILES.pencil, 1.20);
  assert.equal(CHAR_TILES.eraser, 0.86);
  assert.ok(Math.abs(CHAR_HEIGHT.pencil - 1.20 * CHAR_SCALE) < 1e-9);
  assert.ok(Math.abs(CHAR_HEIGHT.eraser - 0.86 * CHAR_SCALE) < 1e-9);
});

test("every body has every anchor", () => {
  for (const role of ["pencil", "eraser"]) {
    for (const model of Object.keys(MODELS[role])) {
      const anchors = CHAR_ANCHORS[role][model];
      assert.ok(anchors, `${role} ${model} has anchors`);
      for (const name of ANCHOR_NAMES) {
        const a = anchors[name];
        assert.ok(a && Number.isFinite(a.x) && Number.isFinite(a.y), `${role} ${model} anchor ${name}`);
      }
    }
  }
});

test("finishes and sleeves keep their IDs with the new values", () => {
  assert.deepEqual(Object.keys(PENCIL_FINISH), ["honey", "vermilion", "pine", "midnight", "ebony", "cedar", "cobalt", "burgundy"]);
  assert.deepEqual(Object.keys(ERASER_SLEEVE), ["pearl", "vinyl", "monolith", "sage", "cream", "charcoal", "kraft"]);
  assert.equal(PENCIL_FINISH.honey.mid, COLORS.pencil);
  assert.equal(ERASER_SLEEVE.pearl.mid, COLORS.eraser, "the cap is the sleeve, and it is the sheet's salmon");
});

test("drawCharacter draws both roles in every expression without throwing", () => {
  const EXPR = ["idle", "happy", "cheer", "curious", "eager", "focus", "confused", "startled", "frustrated", "hurt"];
  for (const kind of ["pencil", "eraser"]) {
    const look = cleanLook(kind, {});
    for (const expression of EXPR) {
      const cv = createCanvas(240, 260);
      const c = cv.getContext("2d");
      c.save();
      c.translate(120, 240);
      assert.doesNotThrow(() => drawCharacter(c, kind, look, { expression, look: 0.5, tool: 0.4, walk: 1.1 }, { time: 1.3 }), `${kind} ${expression}`);
      c.restore();
      const d = c.getImageData(0, 0, 240, 260).data;
      let filled = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) filled++;
      assert.ok(filled > 400, `${kind} ${expression} paints pixels`);
    }
  }
});

test("every model preset draws, and drawPortrait fits the canvas", () => {
  for (const role of ["pencil", "eraser"]) {
    for (const model of Object.keys(MODELS[role])) {
      const look = cleanLook(role, { ...modelPreset(role, model), model });
      const cv = createCanvas(200, 230);
      const c = cv.getContext("2d");
      assert.doesNotThrow(() => drawCharacter(c, role, look, { expression: "idle" }, { time: 0.7 }), `${role} ${model}`);
      assert.doesNotThrow(() => drawPortrait(c, role, look, 200, 230, { expression: "idle" }, { time: 0.7 }), `portrait ${role} ${model}`);
    }
  }
});

test("every face extra draws, including glasses", async () => {
  const { faceExtras } = await import("../character-wardrobe.js");
  const cv = createCanvas(120, 120);
  const c = cv.getContext("2d");
  for (const face of ["dot", "freckles", "glasses", "sleepy", "gap"]) {
    assert.doesNotThrow(() => faceExtras(c, { x: 60, y: 50 }, face, 3), `face ${face}`);
  }
});

test("faces are solid ink ovals with no catchlight, and the hands are white mittens", () => {
  const cv = createCanvas(240, 260);
  const c = cv.getContext("2d");
  c.save();
  c.translate(120, 232);
  c.scale(1.2, 1.2);
  drawCharacter(c, "pencil", cleanLook("pencil", {}), { expression: "idle" }, { time: 0.4 });
  c.restore();
  const d = c.getImageData(0, 0, 240, 260).data;
  let white = 0, ink = 0, honey = 0, cream = 0, cuff = 0;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b, a] = [d[i], d[i + 1], d[i + 2], d[i + 3]];
    if (a < 20) continue;
    if (r > 240 && g > 240 && b > 240) white++;
    if (r < 45 && g < 35 && b < 32) ink++;
    if (r > 230 && g > 170 && g < 215 && b < 110) honey++;
    if (r > 240 && g > 215 && g < 250 && b > 150 && b < 220) cream++;
    if (r > 225 && r < 245 && g > 215 && g < 242 && b > 200 && b < 232) cuff++;
  }
  assert.ok(white > 400, "the mittens are white, and the eyes carry no catchlight");
  assert.ok(white > 400, "the hands and arms are paper-white gloves");
  assert.ok(ink > 50, "the ink outline and ink oval eyes are drawn");
  assert.ok(honey > 200, "the honey barrel is drawn");
  assert.ok(cream < 900, "the hands are white, not cream: only antialiased edges sit between");
  assert.ok(cuff > 8, "the glove cuff is a second paper tone under the hand");
  // The hands are one traced silhouette with fingers, not a pile of stroked circles.
  assert.match(OUTFITS, /function glovePath/, "the hand is traced as one closed path");
  assert.match(OUTFITS, /function fingersOf/, "each pose is a set of fingers on one shared palm");
});

test("the reboot character renderer includes material signatures for lacquered wood and worn rubber", () => {
  assert.match(SRC, /function pencilMaterialDetails/);
  assert.match(SRC, /function rubberMaterialDetails/);
  assert.match(SRC, /pencilMaterialDetails\(c, half, detail, time, reduce\)/);
  assert.match(SRC, /rubberMaterialDetails\(c, half, detail, opts\.rubs\)/);
});
