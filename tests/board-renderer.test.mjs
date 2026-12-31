// board-renderer.js — one renderer for the TV board, the phone pad and the level thumbnails.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { drawBoard, SOLID, isSolid } from "../board-renderer.js";
import { LEVELS } from "../levels.js";
import { chapterLook } from "../worlds.js";
import { chapterOf } from "../board-renderer.js";

const ALL_CODES = ["#", "p", "f", "i", "=", "o", "g", "^", "b", "u", "n", "m", "t", "."];

function allCodeLevel() {
  const w = 16, h = 10;
  const tiles = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) row += ALL_CODES[(y * w + x) % ALL_CODES.length];
    tiles.push(row);
  }
  return {
    id: 1, name: "All codes", width: w, height: h, tiles,
    pencilStart: [1, 8], eraserStart: [2, 8],
    pencilDoor: [14, 8], eraserDoor: [15, 8],
    switches: [{ id: 1, x: 4, y: 8, targets: [] }],
  };
}

test("every tile code is known to the board renderer", () => {
  for (const c of ["#", "p", "f", "i", "o", "=", "g"]) assert.ok(isSolid(c), `${c} is solid`);
  for (const c of ["^", "b", "u", "n", "m", "t", "."]) assert.ok(!isSolid(c), `${c} is not solid`);
  for (const c of ALL_CODES) assert.ok(c in Object.fromEntries(ALL_CODES.map((k) => [k, true])), c);
  assert.ok(SOLID.size >= 7);
});

test("drawBoard draws every tile code at every detail without throwing", () => {
  const L = allCodeLevel();
  const view = { grid: L.tiles.map((r) => r.split("")), players: {} };
  for (const detail of ["full", "thumb", "pad"]) {
    const cv = createCanvas(640, 360);
    const c = cv.getContext("2d");
    assert.doesNotThrow(() => {
      if (detail === "full") drawBoard(c, L, view, chapterLook(chapterOf(L.id)), "full", { ox: 10, oy: 10, t: 20, W: 640, H: 360 });
      else if (detail === "thumb") drawBoard(c, L, view, chapterLook(chapterOf(L.id)), "thumb", { width: 240, height: 140 });
      else drawBoard(c, L, view, chapterLook(chapterOf(L.id)), "pad", { scale: 32, w: 320, h: 320, toPx: (x, y) => ({ x: x * 32, y: y * 32 }) });
    }, `detail ${detail}`);
  }
});

test("drawBoard handles every shipped level in the three detail modes", () => {
  for (const L of LEVELS) {
    const view = { grid: L.tiles.map((r) => r.split("")), players: {} };
    for (const detail of ["full", "thumb", "pad"]) {
      const cv = createCanvas(320, 180);
      const c = cv.getContext("2d");
      assert.doesNotThrow(() => {
        if (detail === "full") drawBoard(c, L, view, null, "full", { ox: 0, oy: 0, t: 10, W: 320, H: 180 });
        else if (detail === "thumb") drawBoard(c, L, null, null, "thumb", { width: 160, height: 90 });
        else drawBoard(c, L, view, null, "pad", { scale: 20, w: 200, h: 200, toPx: (x, y) => ({ x: x * 20, y: y * 20 }) });
      }, `level ${L.id} ${detail}`);
    }
  }
});
