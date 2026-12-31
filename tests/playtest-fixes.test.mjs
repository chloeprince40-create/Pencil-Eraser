import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initState, step, applyStrokeToState, starsFor, ERASER_DAB_COST } from "../game.js";
import { LEVELS, PAR, stage } from "../levels.js";
import { WORLDS } from "../worlds.js";
import { SFX_NAMES } from "../audio-manager.js";
import { FRAME_STEPS, frameStepsCrossed } from "../unlocks.js";
import { createSaveManager } from "../save-manager.js";

const root = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
const read = (f) => readFileSync(root(f), "utf8");

test("the inkwell refills dust up to the level budget and never past it", () => {
  const L = stage(91, "Well", 24, [], 8, 4);
  L.actors = [{ kind: "drop", x: 20, w: 1, every: 9, jam: true }];
  const s = initState(L);
  assert.equal(s.dir.wells.length, 1, "a stage with a jam actor carries an inkwell");
  assert.equal(s.meters.eraserMax, 4);
  s.meters.eraser = 3.5;
  s.meters.pencil = 7;
  for (let i = 0; i < 60 * 22; i++) { s.players.pencil.x = 3.5; step(s, {}, 1 / 60); }
  assert.ok(s.meters.eraser <= 4 + 1e-9, `dust ${s.meters.eraser} must not exceed the budget 4`);
  assert.ok(s.meters.eraser > 3.5, "the well still paid out once");
  assert.ok(s.meters.pencil <= s.meters.pencilMax + 1e-9, `ink ${s.meters.pencil} stays capped`);
});

test("a dry nib or empty eraser answers the stroke instead of staying silent", () => {
  const L = stage(92, "Dry", 24, [], 2, 2);
  const s = initState(L);
  const px = s.players.pencil.x, py = s.players.pencil.y;
  s.meters.pencil = 0;
  const r1 = applyStrokeToState(s, 0, [{ x: px + 0.5, y: py - 1 }, { x: px + 1, y: py - 1 }]);
  assert.equal(r1.reason, "no_ink");
  assert.equal(r1.points, 0);
  assert.equal(s.inkStrokes.length, 0);
  s.meters.eraser = ERASER_DAB_COST / 2;
  const r2 = applyStrokeToState(s, 1, [{ x: s.players.eraser.x + 0.5, y: s.players.eraser.y - 1 }]);
  assert.equal(r2.reason, "no_dust");
  assert.equal(r2.points, 0);
  assert.equal(s.meters.eraser, ERASER_DAB_COST / 2, "a failed rub costs nothing");
  // With ink in the meter a real line still works and is not reported as empty.
  s.meters.pencil = 2;
  const r3 = applyStrokeToState(s, 0, [{ x: px + 0.5, y: py - 2.5 }, { x: px + 1.5, y: py - 2.5 }]);
  assert.equal(r3.reason, undefined);
  assert.ok(r3.points >= 2);
});

test("par times are per level and every clean plan still earns three stars", () => {
  assert.equal(Object.keys(PAR).length, 30);
  for (const L of LEVELS) {
    assert.equal(L.par, PAR[L.id], `level ${L.id} par comes from the table`);
    assert.ok(L.par >= 24 && L.par <= 44, `level ${L.id} par ${L.par} is a real target, not a placeholder`);
    assert.equal(starsFor(L, L.par - 0.5), 3, `level ${L.id}: just under par is three stars`);
    assert.equal(starsFor(L, L.par + 1), 2, `level ${L.id}: just over par is two stars`);
    assert.equal(starsFor(L, L.par + 31), 1, `level ${L.id}: well over par is one star`);
  }
  // A variety of pars, not one copied default.
  assert.ok(new Set(LEVELS.map((L) => L.par)).size >= 8);
});

test("every level knows its reel, and every world is available with its boss last", () => {
  for (const L of LEVELS) assert.equal(L.reel, Math.ceil(L.id / 5), `level ${L.id} reel`);
  for (const w of WORLDS) {
    assert.equal(w.status, "available", `${w.name} is built`);
    assert.equal(w.boss, w.last, `${w.name} ends on its boss`);
  }
});

test("level briefs describe the real stages in English and French", () => {
  const app = read("app.js");
  const start = app.indexOf("const I18N = {");
  const end = app.indexOf("function T(k)", start);
  const i18n = app.slice(start, end);
  const frAt = i18n.indexOf("  fr: {");
  const en = i18n.slice(0, frAt), fr = i18n.slice(frAt);
  const val = (block, key) => {
    const m = block.match(new RegExp(`${key}:\\s*("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')`));
    return m ? m[1].slice(1, -1) : null;
  };
  for (let id = 1; id <= 30; id++) {
    for (const [lang, block] of [["en", en], ["fr", fr]]) {
      const b = val(block, `brief${id}`);
      assert.ok(b && b.length > 20, `brief${id} exists in ${lang}`);
      assert.doesNotMatch(b, /portal|enveloppe|ramp|rampe|crumbling|qui s'effondre|ledge|corniche|timed gate/i,
        `brief${id} (${lang}) must not describe the old corridor levels`);
    }
  }
  // The finale and title keys are not shadowed by a later duplicate any more.
  assert.equal((en.match(/\btheEnd:/g) || []).length, 1, "one theEnd key in English");
  assert.equal((fr.match(/\btheEnd:/g) || []).length, 1, "one theEnd key in French");
  assert.match(val(en, "theEnd") || "", /The End/);
  // The game is called Pencil & Eraser everywhere, including the reconnect note.
  assert.doesNotMatch(app, /Ink & Rubber/);
  assert.match(app, /open Pencil & Eraser, type this code/);
});

test("every sound the TV asks for has a voice in the audio manager", () => {
  const app = read("app.js");
  const audio = read("audio-manager.js");
  const used = new Set();
  for (const m of app.matchAll(/audio\.sfx\('([a-zA-Z_]+)'\)/g)) used.add(m[1]);
  // The jump and land cues are chosen by expression in the event listeners.
  for (const n of ["pencilJump", "eraserJump", "pencilLand", "eraserLand"]) used.add(n);
  const implemented = new Set();
  const body = audio.slice(audio.indexOf("function sfx(name)"));
  for (const m of body.matchAll(/case '([a-zA-Z_]+)':/g)) implemented.add(m[1]);
  for (const n of used) {
    assert.ok(SFX_NAMES.includes(n), `${n} is listed in SFX_NAMES`);
    assert.ok(implemented.has(n), `${n} has a case in sfx()`);
  }
});

test("the clear screen, frame accounting and reconnect fixes stay in the source", () => {
  const app = read("app.js");
  // A lost frame is saved under the current level, not an undefined LV (ReferenceError at runtime).
  assert.doesNotMatch(app, /recordFrame\(LV\.id\)/);
  assert.match(app, /recordFrame\(LEVELS\[currentLevel\]\.id\)/);
  // A replayed (already owned) frame never prints an old frame-step unlock card.
  assert.match(app, /frameStepsCrossed\(framesNow - \(frameNewThisRun \? 1 : 0\), framesNow\)/);
  // A phone that reconnects mid-level gets the level card again, leaving the customize page.
  assert.match(app, /function broadcastLevelInfo\(\)/);
  assert.match(app, /if \(gameState\) broadcastLevelInfo\(\);/);
  // The phone cannot skip the clear card or the finale ending before the TV has shown it.
  assert.match(app, /if \(clearScreen && !clearPending\) nextLevel\(\);/);
  // The canvas overlays are drawn in the canvas's own device pixels, not halved on high-DPI screens.
  assert.doesNotMatch(app, /canvas\.width \/ dpr/);
  // ?mode=none (documented) is the TV review screen with no phones.
  assert.match(app, /modeParam === 'none' \? 'tv'/);
  assert.match(app, /const soloPreview = params\.get\('solo'\) === '1' \|\| params\.get\('mode'\) === 'none';/);
  // Arrow buttons keep only a short minimum hold, so a tap nudges instead of taking a whole tile.
  assert.match(app, /bindHold\('btnLeft'.*, 120\);/);
  assert.match(app, /bindHold\('btnRight'.*, 120\);/);
});

test("the clear card fits a 720p TV without scrolling", () => {
  const css = read("styles.css");
  assert.match(css, /\.clearStars\{display:flex;align-items:center;justify-content:center/);
  assert.match(css, /#clearDot\{width:108px;height:108px;flex:none\}/);
  assert.match(css, /\.clearPanel\{[^}]*max-height:100%/);
});

// Only a newly recorded frame can cross a frame step: replaying an old frame must not show a card.
test("only a newly recorded frame can cross a frame step", () => {
  const mem = { _v: null, getItem() { return this._v; }, setItem(k, v) { this._v = v; }, removeItem() { this._v = null; } };
  const save = createSaveManager(mem, LEVELS);
  save.load();
  const n = FRAME_STEPS[0].frames;
  for (let id = 1; id < n; id++) assert.equal(save.recordFrame(id).found, true, `first frame ${id}`);
  const before = save.framesFound();
  assert.equal(before, n - 1);
  assert.ok(frameStepsCrossed(before, before + 1).length >= 1, "the new frame crosses a step");
  const first = save.recordFrame(n);
  assert.equal(first.found, true, "the frame that reaches the step is new");
  const now = save.framesFound();
  assert.ok(frameStepsCrossed(now - 1, now).length >= 1, "a new frame shows the unlock card");
  // The same stage cleared again: the frame was already owned, so no card is shown.
  assert.equal(save.recordFrame(n).found, false, "a replayed frame is not new");
  assert.deepEqual(frameStepsCrossed(now - 0, save.framesFound()), [], "a replayed frame crosses nothing");
});
