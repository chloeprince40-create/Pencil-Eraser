// Regression tests for the player-feedback fixes: automatic zoom, the level 2 sharpener redraw,
// the level 3 mug stage (no black inkwells, always passable) and mitten hands.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AUTO_ZOOM, MAX_APART, levelZoomBias, autoZoomTarget, autoZoomFocus, autoZoomWindow,
  createAutoZoom, stepAutoZoom,
} from "../camera.js";
import { LEVELS } from "../levels.js";
import { createDirector } from "../director.js";
import { PLANS } from "./plans.mjs";
import { runLevel } from "./harness.mjs";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const APP = read("app.js");
const HTML = read("index.html");
const CSS = read("styles.css");
const ART = read("actor-art.js");
const DIRECTOR = read("director.js");

test("the manual zoom buttons and keys are gone; zoom is automatic", () => {
  for (const [name, src] of [["app.js", APP], ["index.html", HTML], ["styles.css", CSS]]) {
    assert.doesNotMatch(src, /cameraZoom|zoomInBtn|zoomOutBtn|zoomResetBtn|manualCameraZoom|setManualZoom/, name);
  }
  assert.match(APP, /stepAutoZoom\(autoZoom, LV, V\.players/);
  assert.match(APP, /const totalZoom = cam\.zoom \* autoZoom\.zoom/);
  assert.match(APP, /ox \+ autoZoom\.focusX \* t/);
});

test("automatic zoom is closer together and wider apart, and the level changes it", () => {
  const L = { id: 5, width: 24 };
  const together = { pencil: { x: 8, y: 11 }, eraser: { x: 8.6, y: 11 } };
  const apart = { pencil: { x: 3, y: 11 }, eraser: { x: 17, y: 11 } };
  const zt = autoZoomTarget(L, together);
  const za = autoZoomTarget(L, apart);
  assert.ok(zt > za, "together is tighter than apart");
  assert.ok(zt <= AUTO_ZOOM.max && za >= AUTO_ZOOM.min);
  // On different ledges they read as apart even if the columns line up.
  assert.ok(autoZoomTarget(L, { pencil: { x: 8, y: 6 }, eraser: { x: 8.6, y: 11 } }) < zt);
  // Level bias: small opener stages are tighter than big 48-wide stages and boss arenas.
  assert.ok(levelZoomBias({ id: 1, width: 24 }) > levelZoomBias({ id: 30, width: 48 }));
  assert.ok(levelZoomBias({ boss: true, width: 24 }) < levelZoomBias({ id: 8, width: 24 }));
  // A wide 48-wide stage zooms further out than a 24-wide stage for the same pair.
  const pair = { pencil: { x: 10, y: 11 }, eraser: { x: 13, y: 11 } };
  assert.ok(autoZoomTarget({ id: 20, width: 48 }, pair) < autoZoomTarget({ id: 20, width: 24 }, pair));
});

test("automatic zoom always keeps both players inside the frame", () => {
  for (const W of [24, 32, 48]) {
    const L = { id: 5, width: W };
    for (const sep of [0, 4, 10, MAX_APART]) {
      for (const start of [0, 4, Math.max(0, W / 2 - sep / 2), W - 1 - sep]) {
        if (start < 0 || start + sep > W - 1) continue;
        const players = { pencil: { x: start, y: 11 }, eraser: { x: start + sep, y: 11 } };
        const z = autoZoomTarget(L, players);
        const win = autoZoomWindow(L, players, z);
        assert.ok(win.left >= -1e-9 && win.right <= W + 1e-9, `window inside stage W=${W} sep=${sep}`);
        assert.ok(win.left <= start + 1e-9 && win.right >= start + sep - 1e-9, `both players visible W=${W} sep=${sep}`);
        assert.ok(win.visible >= sep + AUTO_ZOOM.pad - 1e-6);
        // The focus is clamped inside the stage.
        const f = autoZoomFocus(L, players, z);
        assert.ok(f >= win.visible / 2 - 1e-9 && f <= W - win.visible / 2 + 1e-9);
      }
    }
  }
});

test("automatic zoom starts framed and eases without snapping", () => {
  const L = { id: 4, width: 24 };
  const near = { pencil: { x: 4, y: 11 }, eraser: { x: 4.5, y: 11 } };
  const far = { pencil: { x: 4, y: 11 }, eraser: { x: 16, y: 11 } };
  const az = createAutoZoom();
  stepAutoZoom(az, L, near, 1 / 60);
  assert.equal(az.zoom, az.target, "first frame is already framed");
  const before = az.zoom;
  stepAutoZoom(az, L, far, 1 / 60);
  assert.ok(az.zoom < before && az.zoom > az.target, "eases toward the wider target");
  for (let i = 0; i < 240; i++) stepAutoZoom(az, L, far, 1 / 60);
  assert.ok(Math.abs(az.zoom - az.target) < 0.01, "settles on the target");
});

test("level 3 has no inkwells and wins with the real physics, even with timing slips", () => {
  const L3 = LEVELS.find((l) => l.id === 3);
  assert.ok(L3, "level 3 exists");
  assert.equal(L3.noWells, true);
  assert.equal(createDirector(L3).wells.length, 0, "no inkwell bottles on level 3");
  assert.match(DIRECTOR, /if \(!level\.noWells && actors\.some/);
  // A drop that jams on ink this frame is frozen before any hit test, so re-jamming above a
  // player can never kill them (this was the flaky level 3 death).
  assert.match(DIRECTOR, /dir\.events\.push\('jam'\); return;/);

  const plain = runLevel(L3, PLANS[3]);
  assert.equal(plain.won, true, "scripted plan wins level 3");
  let seed = 123456789;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let round = 0; round < 3; round++) {
    const slip = [];
    const strength = round === 0 ? 0.05 : 0.18;
    for (const step of PLANS[3]) {
      if (rnd() < 0.7) slip.push({ wait: rnd() * strength });
      slip.push(step);
    }
    const res = runLevel(L3, slip);
    assert.equal(res.won, true, `level 3 wins round ${round} with ${strength}s slips`);
  }
});

test("the hands are mitten paws, not fingers", () => {
  const outfits = read("character-outfits.js");
  assert.match(outfits, /function glovePath/);
  assert.match(outfits, /function fingersOf/);
  assert.match(outfits, /soft mitten paws, not human hands/);
  // The old four-finger silhouette (a separate arc per fingertip) is gone.
  assert.doesNotMatch(outfits, /q\.arc\(f\.x, f\.top \+ f\.r, f\.r, Math\.PI, 0\)/);
});

test("the level 2 sharpener is a flat cute machine, not a brown gradient slab", () => {
  assert.doesNotMatch(ART, /createLinearGradient\(x - 2\.2 \* t/);
  assert.match(ART, /a big, friendly grumpy sharpener that rolls in from the left/);
  assert.match(ART, /Grumpy face low on the body/);
});
