// §6 flow and camera, tested as rules: the timings the spec names, the exit codes, the build-in
// spacing, and the 24-column camera with its dead zone, its 20-tile limit and its checkpoints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGE_START, CLEAR, DEATH, EXIT_CODES, TRANSITIONS, BUILD_IN, REEL_NUMERALS,
  startPhase, startCamera, sceneTitle, exitCodeOf, transitionFor, clearStep, deathStep,
  buildInProgress, buildInSquash, buildInSeconds, playReelPlan, isExitCode, drawTransition,
} from '../flow.js';
import {
  VIEW_COLS, DEAD_ZONE, MAX_APART, SHAKE_AMOUNT, SHAKE_MS, PUSH_IN, CHECKPOINT_COLUMN,
  createCamera, followCamera, cameraScrolls, limitSeparation, impact, pushIn, letterbox,
  shakeOffset, letterboxBars, checkpointAfter, clampCameraX, maxCameraX, viewWidth,
} from '../camera.js';
import { LEVELS } from '../levels.js';
import { createCanvas } from '@napi-rs/canvas';

test('the stage start is 1.0 s: title 0.4, iris 0.3, pull back 0.3', () => {
  assert.equal(STAGE_START.total, 1.0);
  assert.equal(STAGE_START.title + STAGE_START.iris + STAGE_START.pull, STAGE_START.total);
  assert.equal(startPhase(0).phase, 'title');
  assert.equal(startPhase(0.39).phase, 'title');
  assert.equal(startPhase(0.45).phase, 'iris');
  assert.equal(startPhase(0.75).phase, 'pull');
  assert.equal(startPhase(0.99).phase, 'pull');
  assert.equal(startPhase(1.0).done, true);
});

test('the camera pulls back to the players during the start', () => {
  assert.ok(startCamera(0.4).zoom > 1.5, 'pushed in on the prop');
  assert.equal(startCamera(0.4).iris, 0, 'still behind the iris');
  assert.equal(startCamera(2.0).iris, 1);
  assert.equal(startCamera(3).zoom, 1);
  assert.equal(startCamera(3).focus, 'players');
});

test('a title card reads Reel III · Scene 2 · The Clock Falls', () => {
  const level = { name: 'The Clock Falls', reel: 3 };
  assert.equal(sceneTitle(level, 1), 'Reel III \u00b7 Scene 2 \u00b7 The Clock Falls');
  assert.equal(sceneTitle({ name: 'Mug Stomp', reel: 1 }, 2), 'Reel I \u00b7 Scene 3 \u00b7 Mug Stomp');
  assert.equal(REEL_NUMERALS.length, 6);
});

test('clear shows stars on the live stage for 1.5 s, then the exit', () => {
  assert.equal(CLEAR.stars, 1.5);
  const early = clearStep(0.1, 0.9);
  assert.equal(early.phase, 'highfive');
  const mid = clearStep(1.0, 0.9);
  assert.equal(mid.phase, 'stars');
  assert.ok(mid.stars >= 1 && mid.stars <= 3);
  const late = clearStep(2.6, 0.8);
  assert.equal(late.phase, 'exit');
  assert.ok(late.exitP > 0 && late.exitP <= 1);
});

test('death plays again within 1.5 s', () => {
  assert.equal(DEATH.total, 1.5);
  assert.equal(deathStep(0.1).phase, 'ghost');
  assert.equal(deathStep(0.6).phase, 'iris-in');
  assert.equal(deathStep(1.0).phase, 'hold');
  assert.equal(deathStep(1.4).phase, 'iris-out');
  assert.ok(deathStep(1.4).iris < 0.5, 'the iris is opening again');
});

test('the six exit transitions are named and timed', () => {
  assert.deepEqual([...EXIT_CODES], ['IR', 'WALK', 'WIPE', 'SPLAT', 'FLIP', 'DROP']);
  for (const code of EXIT_CODES) {
    assert.ok(isExitCode(code));
    assert.equal(TRANSITIONS[code].name.length > 2, true);
    assert.ok(TRANSITIONS[code].seconds >= 0.5 && TRANSITIONS[code].seconds <= 1.5);
  }
  assert.equal(transitionFor('nonsense').name, 'Iris', 'unknown codes fall back to the iris');
});

test('every reel I stage names a real exit code', () => {
  for (const L of LEVELS.slice(0, 5)) {
    assert.ok(isExitCode(L.exit), `${L.name} has exit ${L.exit}`);
    assert.equal(exitCodeOf(L), L.exit);
  }
  // Stage 2 walks through, stage 4 splats, stage 3 wipes: the reel's own rhythm.
  assert.equal(exitCodeOf(LEVELS[1]), 'WALK');
  assert.equal(exitCodeOf(LEVELS[2]), 'WIPE');
  assert.equal(exitCodeOf(LEVELS[3]), 'SPLAT');
});

test('build-in drops tiles left to right, 25 ms apart', () => {
  assert.equal(BUILD_IN.perColumn, 0.025);
  assert.equal(buildInProgress(0, 0), 0);
  assert.ok(buildInProgress(BUILD_IN.drop, 0) === 1, 'column 0 has landed');
  assert.ok(buildInProgress(BUILD_IN.drop, 4) < 1, 'column 4 has not started yet');
  assert.ok(buildInProgress(4 * BUILD_IN.perColumn + BUILD_IN.drop, 4) === 1);
  assert.ok(buildInProgress(0.1, 2) > 0 && buildInProgress(0.1, 2) < 1);
  const squash = buildInSquash(BUILD_IN.perColumn * 3 + BUILD_IN.drop + 0.02, 3);
  assert.ok(squash > 0 && squash < 0.2, 'a landed tile squashes');
  assert.ok(buildInSeconds(24) > BUILD_IN.drop, 'a full stage takes longer than one drop');
  assert.ok(buildInSeconds(48) > buildInSeconds(24), 'a wide stage builds in over more time');
});

test('a reel plays back to back, and only ends with a results panel', () => {
  const levels = LEVELS.map((l) => ({ ...l, reel: Math.ceil(l.id / 5) }));
  const plan = playReelPlan(levels);
  assert.equal(plan.reels.length, 6, 'thirty stages make six reels of five');
  assert.equal(plan.order[0].id, 1);
  assert.equal(plan.endsReel(levels[4]), true, 'stage 5 ends reel I');
  assert.equal(plan.endsReel(levels[9]), true, 'stage 10 ends reel II');
  assert.equal(plan.endsReel(levels[14]), true, 'stage 15 ends reel III');
  assert.equal(plan.endsReel(levels[19]), true, 'stage 20 ends reel IV');
  assert.equal(plan.endsReel(levels[24]), true, 'stage 25 ends reel V');
  assert.equal(plan.endsReel(levels[29]), true, 'stage 30 ends the picture');
  assert.equal(plan.next(levels[29]), null, 'and there is nothing after it');
  assert.equal(plan.endsReel(levels[3]), false, 'stage 4 does not');
  assert.equal(plan.next(levels[0]).id, 2, 'the next stage follows on with no menu');
});

test('the camera shows 24 columns and clamps to the stage', () => {
  assert.equal(VIEW_COLS, 24);
  assert.equal(viewWidth(24), 24);
  assert.equal(viewWidth(48), 24);
  assert.equal(maxCameraX(48), 24);
  assert.equal(clampCameraX(-5, 48), 0);
  assert.equal(clampCameraX(99, 48), 24);
  assert.equal(cameraScrolls({ width: 24 }), false);
  assert.equal(cameraScrolls({ width: 48 }), true);
  assert.equal(cameraScrolls({ width: 24, boss: 'The Snip Sisters' }), true);
});

test('the camera follows the midpoint with a 1.5-tile dead zone', () => {
  assert.equal(DEAD_ZONE, 1.5);
  const cam = createCamera(48);
  // Players at the far left: the camera stays put.
  followCamera(cam, { pencil: { x: 2 }, eraser: { x: 1 } }, 1 / 60);
  assert.equal(cam.x, 0);
  // Both far right: the camera has followed, but never past the stage edge.
  const cam2 = createCamera(48);
  for (let i = 0; i < 200; i++) followCamera(cam2, { pencil: { x: 46 }, eraser: { x: 45 } }, 1 / 60);
  assert.ok(cam2.x > 20 && cam2.x <= 24, `camera x ${cam2.x}`);
  // A small nudge inside the dead zone is ignored.
  const cam3 = createCamera(48);
  cam3.x = 10; cam3.centre = 22;
  const before = cam3.x;
  followCamera(cam3, { pencil: { x: 22.4 }, eraser: { x: 21.4 } }, 1 / 60);
  assert.equal(cam3.x, before);
});

test('players may not be more than 20 tiles apart', () => {
  assert.equal(MAX_APART, 20);
  assert.deepEqual(limitSeparation(10, 9), { pencil: 0, eraser: 0 });
  const far = limitSeparation(30, 5);
  assert.ok(Math.abs(far.eraser) > 0, 'the trailing player is brought along');
  assert.equal(far.pencil, 0);
  const back = limitSeparation(5, 30);
  assert.ok(Math.abs(back.pencil) > 0);
  assert.equal(back.eraser, 0);
});

test('impact shake is 0.15 tile for 180 ms, and the push-in is 1.15x', () => {
  assert.equal(SHAKE_AMOUNT, 0.15);
  assert.equal(SHAKE_MS, 180);
  assert.equal(PUSH_IN, 1.15);
  const cam = createCamera(48);
  impact(cam);
  assert.equal(cam.shake, SHAKE_AMOUNT);
  for (let i = 0; i < 20; i++) followCamera(cam, { pencil: { x: 10 }, eraser: { x: 9 } }, 1 / 60);
  assert.equal(cam.shake, 0, 'the shake decays inside 180 ms');
  const off = shakeOffset(cam, 1);
  assert.deepEqual(off, { x: 0, y: 0 }, 'no shake offset once it has passed');
  pushIn(cam, true);
  for (let i = 0; i < 120; i++) followCamera(cam, { pencil: { x: 10 }, eraser: { x: 9 } }, 1 / 60);
  assert.ok(Math.abs(cam.zoom - PUSH_IN) < 0.01, 'the push-in eases to 1.15');
});

test('letterbox bars cover the picture only during cutscenes', () => {
  const cam = createCamera(48);
  assert.deepEqual(letterboxBars(cam, 720), { top: 0, bottom: 0 });
  letterbox(cam, true);
  for (let i = 0; i < 120; i++) followCamera(cam, { pencil: { x: 10 }, eraser: { x: 9 } }, 1 / 60);
  const bars = letterboxBars(cam, 720);
  assert.ok(bars.top > 40 && bars.top < 100, `bars ${bars.top}`);
});

test('a death on a 48-wide stage respawns at the checkpoint after column 24', () => {
  assert.equal(CHECKPOINT_COLUMN, 24);
  const wide = { width: 48, height: 12, tiles: Array.from({ length: 12 }, (_, y) => (y === 11 ? '#'.repeat(48) : '.'.repeat(48))) };
  const spot = checkpointAfter(wide);
  assert.ok(spot, 'a checkpoint exists');
  assert.equal(spot.x, 24);
  assert.equal(spot.y, 11);
  assert.equal(checkpointAfter(LEVELS[0]), null, 'a 24-wide stage has none');
});

test('every exit transition can be drawn at any point in its run', () => {
  const canvas = createCanvas(320, 180);
  const ctx = canvas.getContext('2d');
  for (const code of EXIT_CODES) {
    for (const p of [0, 0.25, 0.5, 0.99, 1]) {
      drawTransition(ctx, code, p, 320, 180, { prop: 'mug' });
    }
  }
  assert.ok(true);
});
