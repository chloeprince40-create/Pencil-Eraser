// Regression tests for pause/rejoin when a phone drops during a running level.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const APP = read("app.js");

test("a phone drop pauses the TV: peer_drop sets pausedByDrop and stops music", () => {
  assert.match(APP, /if \(msg\.type === 'peer_drop'\)/);
  assert.match(APP, /pausedByDrop = true;/);
  assert.match(APP, /if \(soundOn\) audio\.stopMusic\(\);/);
  assert.match(APP, /clearInputs\('disconnect'\)/);
});

test("the level clock does not run while a drop pause is held", () => {
  // runSimulation returns early while pausedByDrop is set, so simClock.reset() is called and no steps run.
  assert.match(APP, /if \(!gameState \|\| pausedByUser \|\| pausedByDrop \|\| tipHoldsLevel\(\)/);
  assert.match(APP, /simClock\.reset\(\); return;/);
});

test("rejoin restores the same level, ink, and positions", () => {
  assert.match(APP, /function onPeerJoin/);
  // Rejoin broadcasts the live stage back to the returning phone.
  assert.match(APP, /inkStrokes: gameState\.inkStrokes/);
  assert.match(APP, /pencilPos: \{ x: gameState\.players\.pencil\.x, y: gameState\.players\.pencil\.y \}/);
  assert.match(APP, /eraserPos: \{ x: gameState\.players\.eraser\.x, y: gameState\.players\.eraser\.y \}/);
  assert.match(APP, /type: 'level', level: currentLevel \+ 1/);
});

test("rejoin clears the drop pause only when both players are back", () => {
  assert.match(APP, /if \(peerCount >= 2\) \{\s*const wasDrop = pausedByDrop;/);
  assert.match(APP, /pausedByDrop = false;/);
  assert.match(APP, /if \(wasDrop && soundOn\) audio\.startMusic\(currentTrack\(\)\);/);
  // A single returning player keeps the pause held.
  assert.match(APP, /else if \(pausedByDrop && overlayKind === 'pause'\) showPaused\(\);/);
});

test("progress is not reset on rejoin: no level restart in onPeerJoin", () => {
  const fn = APP.slice(APP.indexOf("function onPeerJoin"), APP.indexOf("function maybeStartGame"));
  assert.doesNotMatch(fn, /startLevel\(/);
  assert.doesNotMatch(fn, /gameState = /);
});

test("the drop pause costs no level time: the clock goes back to the held value", () => {
  assert.match(APP, /dropTimeAt = gameState\.time;/);
  assert.match(APP, /if \(wasDrop && gameState && Number\.isFinite\(dropTimeAt\) && gameState\.time > dropTimeAt\) \{/);
  assert.match(APP, /gameState\.time = dropTimeAt;/);
  assert.match(APP, /simClock\.reset\(\); lastTime = performance\.now\(\);/);
});

test("a returning phone gets the live stage again after it taps Ready", () => {
  assert.match(APP, /function broadcastStage\(\)/);
  assert.match(APP, /type: 'level', level: currentLevel \+ 1/);
  assert.match(APP, /else if \(gameState\) broadcastStage\(\);/);
  assert.match(APP, /if \(gameState && started && \(joinedSlot === 0 \|\| joinedSlot === 1\)\) broadcastStage\(\);/);
});

test("the drop panel names the missing player", () => {
  assert.match(APP, /const missing = \[0, 1\]\.filter/);
  assert.match(APP, /T\(sl === 0 \? 'charPencil' : 'charEraser'\)/);
  assert.match(APP, /T\('dropWaiting'\)\} \$\{missing\.join/);
});
